import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rulesContent = fs.readFileSync('firestore.rules', 'utf8');

test('firestore.rules enforces default-deny catch-all and rules_version 2', () => {
  assert.match(rulesContent, /rules_version = '2';/);
  assert.match(rulesContent, /match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/);
});

test('firestore.rules blocks casino and poker challenge creation while permitting active Challenge Someone categories', () => {
  assert.match(
    rulesContent,
    /data\.category in \['sports', 'location', 'truth_or_dare', 'movie_predictions', 'chess_games', 'coding', 'skill', 'fitness', 'general_knowledge', 'other'\]/
  );
  assert.doesNotMatch(rulesContent, /'casino'/);
  assert.doesNotMatch(rulesContent, /'poker'/);
});

test('firestore.rules enforces invitee reject and creator-only cancel rules on challenges', () => {
  assert.match(rulesContent, /existing\(\)\.invitedUid == request\.auth\.uid/);
  assert.match(rulesContent, /!\('opponentId' in existing\(\)\)/);
});

test('firestore.rules validates nickname and followingIds on /users/{userId}', () => {
  assert.match(rulesContent, /'nickname'/);
  assert.match(rulesContent, /'followingIds'/);
});

test('firestore.rules enforces email_verified on admin and write operations', () => {
  assert.match(rulesContent, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesContent, /isVerifiedUser\(\)/);
});

test('firestore.rules isolates PII inside /users/{userId}/private and restricts wallet_accounts updates', () => {
  assert.match(rulesContent, /match \/private\/\{docId\}/);
  assert.match(rulesContent, /allow list: if false;/);
  assert.match(rulesContent, /match \/wallet_accounts\/\{userId\}/);
});

test('firestore.rules locks resolved prediction markets against hidden admin edits and enforces append-only audit logs', () => {
  assert.match(rulesContent, /match \/prediction_markets\/\{marketId\}/);
  assert.match(rulesContent, /existing\(\)\.resolved == false/);
  assert.match(rulesContent, /match \/market_audit_logs\/\{logId\}/);
  assert.match(rulesContent, /match \/market_trades\/\{tradeId\}/);
  assert.match(rulesContent, /match \/market_disputes\/\{disputeId\}/);
});

test('firestore.rules locks originalSide, originalConfidence, and createdAt on crowdcall_predictions', () => {
  assert.match(rulesContent, /match \/crowdcall_predictions\/\{predictionId\}/);
  assert.match(rulesContent, /incoming\(\)\.originalSide == existing\(\)\.originalSide/);
  assert.match(rulesContent, /incoming\(\)\.originalConfidence == existing\(\)\.originalConfidence/);
  assert.match(rulesContent, /incoming\(\)\.createdAt == existing\(\)\.createdAt/);
  assert.match(rulesContent, /affectedKeys\(\)\.hasOnly\(\['currentSide', 'currentConfidence', 'versions', 'updatedAt'\]\)/);
});

test('firestore.rules protects private prediction_groups via members subcollection and allows safe comment moderation', () => {
  assert.match(rulesContent, /match \/prediction_groups\/\{groupId\}/);
  assert.match(rulesContent, /match \/members\/\{memberUid\}/);
  assert.match(rulesContent, /affectedKeys\(\)\.hasOnly\(\['reported', 'reportReason', 'reportedByUid'\]\)/);
  assert.match(rulesContent, /affectedKeys\(\)\.hasOnly\(\['moderationStatus'\]\)/);
});
