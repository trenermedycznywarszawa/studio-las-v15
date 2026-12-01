# Passwords are generated and encrypted outside Git. Admin keys remain in memory.
#requires -Version 7.0
[CmdletBinding()]
param([switch]$SelfTest,[ValidateSet('mfa-bootstrap','mfa-cleanup','logout','services','boundary','onboarding','owner-process','trainer-flow','pwd','report','questionnaire','contact')][string]$Run)
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
$qaRef='chhwfanicscwmfbdcutt'
$qaEmails=@('attention.trainer@example.test','qa.client@example.test','qa.foreign@example.test')
$repoRoot=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$qaPhase='START'

function Protect-QaState($value) {
  $json=ConvertTo-Json -InputObject $value -Depth 15 -Compress
  $secure=ConvertTo-SecureString -String $json -AsPlainText -Force
  try { return (ConvertFrom-SecureString -SecureString $secure) } finally { $secure.Dispose(); $json=$null }
}
function Unprotect-QaState([string]$encrypted) {
  $secure=ConvertTo-SecureString -String $encrypted
  $pointer=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try { return (ConvertFrom-Json -InputObject ([Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer))) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer);$secure.Dispose() }
}
function Save-QaState($value,[string]$path) {
  $temporary=$path+'.'+[guid]::NewGuid().ToString('N')+'.tmp'
  [IO.File]::WriteAllText($temporary,(Protect-QaState $value),[Text.UTF8Encoding]::new($false))
  [IO.File]::Move($temporary,$path,$true)
}
function Start-PrivateProcess([string]$file,[string]$arguments) {
  $start=[Diagnostics.ProcessStartInfo]::new();$start.FileName=$file;$start.Arguments=$arguments
  $start.UseShellExecute=$false;$start.CreateNoWindow=$true;$start.WindowStyle='Hidden'
  $start.RedirectStandardInput=$true;$start.RedirectStandardOutput=$true;$start.RedirectStandardError=$true
  # Never inherit an administrative credential into unrelated tooling.
  foreach($name in @('SUPABASE_SERVICE_ROLE_KEY','SUPABASE_SECRET_KEY','STUDIO_LAS_QA_ADMIN_KEY','SUPABASE_ACCESS_TOKEN')){$start.EnvironmentVariables.Remove($name)}
  $process=[Diagnostics.Process]::new();$process.StartInfo=$start
  [void]$process.Start();return $process
}
function Invoke-PrivateCli([string]$arguments) {
  $process=Start-PrivateProcess (Get-Command supabase -ErrorAction Stop).Source $arguments
  $errors=$process.StandardError.ReadToEndAsync();$raw=$process.StandardOutput.ReadToEnd();$process.WaitForExit()
  if($process.ExitCode -ne 0){throw 'QA_CLI_FAILED_NO_SECRET_OUTPUT'}
  try { return (ConvertFrom-Json -InputObject $raw) } catch { throw 'QA_CLI_RESPONSE_INVALID' }
  finally { $raw=$null;$process.Dispose() }
}

try {
  if($SelfTest){
    $probe=[pscustomobject]@{projectRef=$qaRef;password='synthetic-DPAPI-roundtrip-only';id=[guid]::NewGuid().ToString()}
    $path=Join-Path ([IO.Path]::GetTempPath()) ('studio-las-vault-test-'+[guid]::NewGuid().ToString('N')+'.dpapi')
    try {
      Save-QaState $probe $path
      if([IO.File]::ReadAllText($path).Contains($probe.password)){throw 'PLAINTEXT_VAULT'}
      $actual=Unprotect-QaState ([IO.File]::ReadAllText($path))
      if($actual.password -ne $probe.password){throw 'VAULT_ROUNDTRIP_FAILED'}
      $probe.id=[guid]::NewGuid().ToString();Save-QaState $probe $path
      if((Unprotect-QaState ([IO.File]::ReadAllText($path))).id -ne $probe.id){throw 'ATOMIC_VAULT_REPLACE_FAILED'}
      $node=Start-PrivateProcess (Get-Command node).Source ('"'+(Join-Path $PSScriptRoot 'provision_qa_auth.mjs')+'"')
      $syntheticPayload=[ordered]@{projectRef='invalid-fixture';origin='https://invalid-fixture.supabase.co';adminKey=('sb_secret_'+('a'*40));accounts=@{fixture=@{password=('a'*55);id=$null}}}
      $node.StandardInput.WriteLine((ConvertTo-Json -InputObject $syntheticPayload -Depth 15 -Compress));$node.StandardInput.Flush();$node.StandardInput.Close()
      $out=$node.StandardOutput.ReadToEnd();$node.WaitForExit()
      if(($out|ConvertFrom-Json).code -ne 'WRONG_QA_TARGET'){Write-Output ('SELFTEST_CHILD: '+$out);throw 'PRIVATE_PIPE_PROTOCOL_FAILED'}
      Write-Output 'PASS: DPAPI roundtrip, no plaintext and atomic checkpoint replacement; no network'
    } finally { if([IO.File]::Exists($path)){[IO.File]::Delete($path)} }
    exit 0
  }
  $qaPhase='PROJECT_IDENTITY';$projects=@(Invoke-PrivateCli 'projects list --output json')
  $target=@($projects|Where-Object {$_.ref -eq $qaRef})
  if($target.Count -ne 1 -or $target[0].name -ne 'studio-las-acceptance-20261201-r2' -or $target[0].organization_id -ne 'kbdoatopmtvxfvgdjcmt' -or $target[0].status -ne 'ACTIVE_HEALTHY'){throw 'QA_PROJECT_IDENTITY_MISMATCH'}
  $vaultDirectory=Join-Path $env:LOCALAPPDATA ('StudioLas\qa\'+$qaRef)
  $vaultPath=Join-Path $vaultDirectory 'auth.dpapi'
  $absoluteVault=[IO.Path]::GetFullPath($vaultPath)
  if($absoluteVault.StartsWith($repoRoot+[IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase)){throw 'VAULT_MUST_BE_OUTSIDE_REPOSITORY'}
  [void][IO.Directory]::CreateDirectory($vaultDirectory)
  if(([IO.File]::GetAttributes($vaultDirectory) -band [IO.FileAttributes]::ReparsePoint) -ne 0){throw 'VAULT_REPARSE_POINT_FORBIDDEN'}
  # Verify the existing private Windows profile ACL; do not change Windows ACLs.
  $privateAcl=Get-Acl -LiteralPath $vaultDirectory
  $owner=[Security.Principal.WindowsIdentity]::GetCurrent().User
  $allowedSids=@($owner.Value,'S-1-5-18','S-1-5-32-544','S-1-3-0')
  foreach($rule in $privateAcl.GetAccessRules($true,$true,[Security.Principal.SecurityIdentifier])){
    if($rule.AccessControlType -eq 'Allow' -and $rule.IdentityReference.Value -notin $allowedSids){throw 'VAULT_DIRECTORY_NOT_PRIVATE'}
  }
  $qaPhase='VAULT_LOAD'
  if([IO.File]::Exists($vaultPath)){$state=Unprotect-QaState ([IO.File]::ReadAllText($vaultPath))}
  else {
    if($Run){throw 'QA_CREDENTIAL_VAULT_MISSING'}
    $accounts=[ordered]@{}
    foreach($email in $qaEmails){$bytes=[byte[]]::new(40);[Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes);$accounts[$email]=[pscustomobject]@{password=[Convert]::ToBase64String($bytes);id=$null}}
    $state=[pscustomobject]@{projectRef=$qaRef;accounts=[pscustomobject]$accounts}
    Save-QaState $state $vaultPath
  }
  if($state.projectRef -ne $qaRef){throw 'VAULT_TARGET_MISMATCH'}
  if($Run) {
    # These are the existing runners: their full fail-closed gate is mandatory.
    $runners=@{'mfa-bootstrap'='e2e_mfa_bootstrap.mjs';'mfa-cleanup'='e2e_mfa_bootstrap.mjs';'logout'='cleanup_qa_auth_sessions.mjs';'services'='e2e_qa_services.mjs';'boundary'='e2e_qa_http_boundary_browser.mjs';'trainer-flow'='e2e_trainer_attention_flow.mjs';'pwd'='e2e_pwd_first_guidance.mjs';'report'='e2e_process_report.mjs';'questionnaire'='e2e_questionnaire_assignment.mjs';'contact'='e2e_client_contact_requests.mjs'}
    if(@($qaEmails|Where-Object {-not $state.accounts.($_).id}).Count){throw 'QA_AUTH_PROVISION_NOT_COMPLETE'}
    if($env:STUDIO_LAS_E2E_PROJECT_REF -ne $qaRef -or $env:STUDIO_LAS_E2E_SUPABASE_URL -ne ('https://'+$qaRef+'.supabase.co')){throw 'QA_RUN_TARGET_MISMATCH'}
    $runners['onboarding']='e2e_qa_onboarding_prepare.mjs'
    $runners['owner-process']='e2e_qa_owner_process.mjs'
    $arguments='"'+(Join-Path $PSScriptRoot $runners[$Run])+'"'
    if($Run -like 'mfa-*'){$arguments+=' '+$Run.Substring(4)}
    $mfaHandoff=Join-Path $vaultDirectory 'mfa-handoff.tmp'
    $mfaVault=Join-Path $vaultDirectory 'mfa.dpapi'
    $start=[Diagnostics.ProcessStartInfo]::new();$start.FileName=(Get-Command node).Source;$start.Arguments=$arguments;$start.WorkingDirectory=$repoRoot
    $start.UseShellExecute=$false;$start.CreateNoWindow=$true;$start.RedirectStandardOutput=$true;$start.RedirectStandardError=$true
    foreach($name in @('SUPABASE_SERVICE_ROLE_KEY','SUPABASE_SECRET_KEY','STUDIO_LAS_QA_ADMIN_KEY','SUPABASE_ACCESS_TOKEN')){$start.EnvironmentVariables.Remove($name)}
    $start.EnvironmentVariables['STUDIO_LAS_QA_EMAIL']=$qaEmails[0]
    $start.EnvironmentVariables['STUDIO_LAS_QA_PASSWORD']=$state.accounts.($qaEmails[0]).password
    $start.EnvironmentVariables['STUDIO_LAS_ATTENTION_CLIENT_PASSWORD']=$state.accounts.($qaEmails[1]).password
    $start.EnvironmentVariables['STUDIO_LAS_QA_FOREIGN_PASSWORD']=$state.accounts.($qaEmails[2]).password
    if([IO.File]::Exists($mfaHandoff)){throw 'MFA_HANDOFF_PENDING_RECONCILIATION_REQUIRED'}
    if([IO.File]::Exists($mfaVault)){
      if($Run -eq 'mfa-bootstrap'){throw 'MANAGED_MFA_EXISTS_USE_RELOGIN_NOT_REENROLL'}
      $mfa=Unprotect-QaState ([IO.File]::ReadAllText($mfaVault))
      if($mfa.projectRef -ne $qaRef){throw 'MFA_VAULT_TARGET_MISMATCH'}
      $start.EnvironmentVariables['STUDIO_LAS_QA_TOTP_SECRET']=$mfa.secret
      $start.EnvironmentVariables['STUDIO_LAS_QA_E2E_FACTOR_ID']=$mfa.factorId
    } elseif($Run -ne 'mfa-bootstrap'){throw 'QA_MFA_VAULT_MISSING'}
    $start.EnvironmentVariables['GITHUB_ENV']=$mfaHandoff
    $node=[Diagnostics.Process]::new();$node.StartInfo=$start;[void]$node.Start()
    $stderrTask=$node.StandardError.ReadToEndAsync();$stdout=$node.StandardOutput.ReadToEnd();$node.WaitForExit()
    # Existing bootstrap prints a GitHub mask directive containing the secret.
    # Never relay its raw output to a local terminal or tool log.
    if($node.ExitCode -ne 0){
      if($Run -eq 'owner-process'){
        $runnerErrors=$stderrTask.GetAwaiter().GetResult()
        $failureKind=if($runnerErrors.Contains('Completed phase must not be repeated')){'ALREADY_COMPLETED'}elseif($runnerErrors.Contains('BLOCKED')){'GATE_BLOCKED'}elseif($runnerErrors.Contains('PHASE_NOT_IMPLEMENTED')){'PHASE_NOT_IMPLEMENTED'}else{'TEST_FAILED'}
        throw ('OWNER_PROCESS_'+$failureKind+'_EXIT_'+$node.ExitCode)
      }
      throw 'EXISTING_E2E_RUNNER_FAILED_GATE_OR_TEST_NO_RAW_LOG_OUTPUT'
    }
    if($Run -eq 'mfa-bootstrap'){
      $entries=@{};foreach($line in [IO.File]::ReadAllLines($mfaHandoff)){if($line -match '^(STUDIO_LAS_QA_TOTP_SECRET|STUDIO_LAS_QA_E2E_FACTOR_ID)=(.+)$'){$entries[$Matches[1]]=$Matches[2]}}
      if(-not $entries.ContainsKey('STUDIO_LAS_QA_TOTP_SECRET') -or -not $entries.ContainsKey('STUDIO_LAS_QA_E2E_FACTOR_ID')){throw 'MFA_HANDOFF_INCOMPLETE'}
      Save-QaState ([pscustomobject]@{projectRef=$qaRef;secret=$entries['STUDIO_LAS_QA_TOTP_SECRET'];factorId=$entries['STUDIO_LAS_QA_E2E_FACTOR_ID']}) $mfaVault
      [IO.File]::Delete($mfaHandoff)
    }
    if($Run -eq 'mfa-cleanup' -and [IO.File]::Exists($mfaVault)){[IO.File]::Delete($mfaVault)}
    Write-Output ('PASS: existing guarded runner '+$Run+'; administrative keys not supplied; no raw credential output')
    exit 0
  }
  $authPayload=[ordered]@{projectRef=$qaRef;origin=('https://'+$qaRef+'.supabase.co');accounts=$state.accounts}
  $qaPhase='CHILD_START';$node=Start-PrivateProcess (Get-Command node -ErrorAction Stop).Source ('"'+(Join-Path $PSScriptRoot 'provision_qa_auth.mjs')+'"')
  $nodeErrors=$node.StandardError.ReadToEndAsync()
  $serializedPayload=ConvertTo-Json -InputObject $authPayload -Depth 15 -Compress
  try { $null=ConvertFrom-Json -InputObject $serializedPayload } catch {throw 'PRIVATE_PAYLOAD_SERIALIZATION_INVALID'}
  $node.StandardInput.WriteLine($serializedPayload)
  $serializedPayload=$null
  $node.StandardInput.Flush()
  $authPayload=$null;$keys=$null;$admin=$null;$result=$null
  while($null -ne ($line=$node.StandardOutput.ReadLine())) {
    $qaPhase='CHILD_EVENT'
    try {$event=ConvertFrom-Json -InputObject $line} catch {throw 'AUTH_CHILD_OUTPUT_INVALID'}
    if($event.type -eq 'created') {
      if($event.email -notin $qaEmails -or $event.id -notmatch '^[0-9a-f-]{36}$'){throw 'AUTH_CHILD_EVENT_INVALID'}
      $qaPhase='CHECKPOINT';$state.accounts.($event.email).id=$event.id;Save-QaState $state $vaultPath
      $node.StandardInput.WriteLine(('{"persistedId":"'+$event.id+'"}'))
      $node.StandardInput.Flush()
    } elseif($event.type -eq 'result'){$result=$event}
    elseif($event.type -eq 'failure'){throw ('AUTH_PROVISION_'+$event.code)}
    else {throw 'AUTH_CHILD_EVENT_INVALID'}
  }
  $node.WaitForExit()
  if($node.ExitCode -ne 0 -or $null -eq $result){throw 'AUTH_PROVISION_INCOMPLETE'}
  Write-Output ($result|ConvertTo-Json -Compress)
  Write-Output 'Passwords: Windows CurrentUser DPAPI outside repository; no credentials printed. Existing MFA preserved.'
} catch {
  if($SelfTest){Write-Output ('SELFTEST_DIAGNOSTIC: '+$_.Exception.GetType().FullName+' '+$_.Exception.Message+' '+$_.ScriptStackTrace)}
  # Never render CLI/Auth response bodies, plaintext state or nested exceptions.
  $code=$_.Exception.Message
  if($code -notmatch '^[A-Z][A-Z0-9_]+$'){$code='QA_AUTH_AUTOMATION_FAILED_'+$qaPhase+'_'+$_.Exception.GetType().Name.ToUpperInvariant()+'_L'+$_.InvocationInfo.ScriptLineNumber}
  Write-Error -Message $code -ErrorAction Continue
  exit 1
} finally {
  $authPayload=$null;$keys=$null;$admin=$null;$state=$null
  $stdout=$null;$mfa=$null;$entries=$null;$serializedPayload=$null
  if(Get-Variable node -ErrorAction SilentlyContinue){if($null -ne $node){if(-not $node.HasExited){$node.Kill()};$node.Dispose()}}
  if(Get-Variable mfaHandoff -ErrorAction SilentlyContinue){
    if([IO.File]::Exists($mfaHandoff)){
      # On failure preserve a recoverable encrypted handoff, never silently
      # remove a server factor or leave its seed in a plaintext artifact.
      Save-QaState ([pscustomobject]@{projectRef=$qaRef;status='RECONCILIATION_REQUIRED';handoff=[IO.File]::ReadAllText($mfaHandoff)}) (Join-Path $vaultDirectory 'mfa-recovery.dpapi')
      [IO.File]::Delete($mfaHandoff)
    }
  }
}
