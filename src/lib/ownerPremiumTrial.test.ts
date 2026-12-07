import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const trialMigration = read('../../supabase/migrations/20261207204026_owner_premium_free_trial.sql');
const submissionGuard = read('../../supabase/migrations/20261207204103_guard_premium_trial_submission_workflow.sql');
const pendingGuard = read('../../supabase/migrations/20261207204653_premium_trial_pending_owner_unique_guard.sql');
const financeGuard = read('../../supabase/migrations/20261207204831_premium_trial_finance_metrics_and_action_guard.sql');
const api = read('./api.ts');
const ownerUi = read('../components/owner/OwnerModules.tsx');
const adminUi = read('../components/admin/BusinessAndModeration.tsx');

test('Premium trial is one-time per Owner and tied to one business', () => {
  assert.match(trialMigration, /owner_id uuid primary key/i);
  assert.match(trialMigration, /business_id uuid not null unique/i);
  assert.match(trialMigration, /submission_id uuid not null unique/i);
  assert.match(trialMigration, /private\.business_premium_trials t where t\.owner_id=v_owner/i);
  assert.match(trialMigration, /private\.effective_plan\(v_business\.id\)<>'free'/i);
});

test('Owner request and Admin approval enforce their server-side identities and permissions', () => {
  assert.match(trialMigration, /v_owner uuid:=auth\.uid\(\)/i);
  assert.match(trialMigration, /p\.role='owner' and p\.is_active=true/i);
  assert.match(trialMigration, /b\.id=p_business_id and b\.owner_id=v_owner/i);
  assert.match(trialMigration, /private\.staff_has_permission\('moderation\.review'\)/i);
  assert.match(trialMigration, /v_business\.status<>'published' or private\.effective_plan/i);
});

test('Trial period is one calendar month and expiry is scheduled', () => {
  assert.match(trialMigration, /v_expires_at:=v_starts_at\+interval '1 month'/i);
  assert.match(trialMigration, /cron\.schedule\('expire-business-premium-trials','\*\/15 \* \* \* \*'/i);
  assert.match(trialMigration, /set status='expired',expired_at=now\(\)/i);
});

test('Private trial ledger and trial submissions cannot be changed through generic table access', () => {
  assert.match(trialMigration, /alter table private\.business_premium_trials enable row level security/i);
  assert.match(trialMigration, /revoke all on table private\.business_premium_trials from public,anon,authenticated,service_role/i);
  assert.match(submissionGuard, /app\.premium_trial_submit/i);
  assert.match(submissionGuard, /app\.premium_trial_review/i);
  assert.match(submissionGuard, /dedicated Admin review workflow/i);
});

test('Concurrent pending requests are blocked and trial access is excluded from paid Finance metrics', () => {
  assert.match(pendingGuard, /create unique index if not exists submissions_one_pending_premium_trial_per_owner/i);
  assert.match(pendingGuard, /status in \('new','in_review'\)/i);
  assert.match(financeGuard, /private\.business_premium_trials t where t\.business_id=b\.id and t\.status=''active''/i);
  assert.match(financeGuard, /p_action is null/i);
});

test('Owner and Admin UI use the dedicated trial RPC workflow', () => {
  assert.match(api, /'premium_trial_request'/);
  assert.match(api, /rpc\('submit_premium_trial_request'/);
  assert.match(api, /rpc\('review_premium_trial_request'/);
  assert.match(ownerUi, /Request Free Trial/);
  assert.match(ownerUi, /trialRequests = requests\.filter/);
  assert.match(adminUi, /Premium Free Trials/);
  assert.match(adminUi, /Approve 1-Month Trial/);
});
