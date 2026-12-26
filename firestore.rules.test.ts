import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Static & structural verification of the "Dirty Dozen" security invariants
 * against firestore.rules and firebase-blueprint.json.
 */
const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');

test('firestore.rules enforces default deny, verified email, and all blueprint collections', () => {
  const rules = fs.readFileSync(rulesPath, 'utf8');
  const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf8')) as {
    firestore: Record<string, unknown>;
  };

  assert.match(rules, /rules_version = '2';/);
  assert.match(rules, /match \/\{document=\*\*\} \{\s*allow read, write: if false;/);
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  assert.match(rules, /function isValidId\(id\)/);
  assert.match(rules, /existsAfter\(\/databases\/\$\(database\)\/documents\/attendances\//);

  const collectionNames = Object.keys(blueprint.firestore).map((p) => p.split('/')[1]);
  for (const col of collectionNames) {
    assert.ok(
      rules.includes(`match /${col}/`),
      `Missing Firestore rules match block for collection /${col}`
    );
  }
});

test('firestore.rules rejects shadow fields, owner spoofing, and client timestamps', () => {
  const rules = fs.readFileSync(rulesPath, 'utf8');
  assert.match(rules, /data\.keys\(\)\.hasAll\(/);
  assert.match(rules, /data\.keys\(\)\.hasOnly\(/);
  assert.match(rules, /affectedKeys\(\)\.hasOnly\(/);
  assert.match(rules, /data\.ownerUid == request\.auth\.uid/);
  assert.match(rules, /data\.createdAt == request\.time/);
  assert.match(rules, /data\.updatedAt == request\.time/);
  assert.match(rules, /function isValidStudentBiodata\(/);
  assert.match(rules, /function isValidSchoolProfile\(/);
  assert.match(rules, /function isValidAccessSettings\(/);
  assert.match(rules, /function isTeacherOrHomeroom\(/);
  assert.match(rules, /function isStudentAccount\(/);
  assert.match(rules, /function isParentAccount\(/);
  assert.match(rules, /isOptionalString\(data, 'nickname', 80\)/);
  assert.match(rules, /isOptionalString\(data, 'linkedUserId', 128\)/);
  assert.match(rules, /isOptionalString\(data, 'linkedChildId', 128\)/);
  assert.match(rules, /uid != request\.auth\.uid/);
});
