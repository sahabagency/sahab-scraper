import test from 'node:test';
import assert from 'node:assert/strict';
import { outboundPolicy, canSendOutbound, recordOutboundSend, suppressDestination } from '../src/outboundGuard.js';

test('outbound configuration fails to bounded defaults and enforces review, limits, suppression', () => {
  const keys = ['OUTBOUND_ENABLED','OUTBOUND_DAILY_LIMIT','OUTBOUND_FOLLOWUP_LIMIT','OUTBOUND_REQUIRE_REVIEW'];
  const before = Object.fromEntries(keys.map(k => [k, process.env[k]]));
  try {
    for (const key of keys) delete process.env[key];
    assert.equal(canSendOutbound({to:'first@example.invalid'}).reason, 'outbound_disabled');
    for (const raw of ['bad','NaN','Infinity','1.5',' ']) {
      process.env.OUTBOUND_DAILY_LIMIT = raw;
      process.env.OUTBOUND_FOLLOWUP_LIMIT = raw;
      assert.equal(outboundPolicy().dailyLimit,10);
      assert.equal(outboundPolicy().followupLimit,2);
    }
    process.env.OUTBOUND_DAILY_LIMIT='999';
    process.env.OUTBOUND_FOLLOWUP_LIMIT='999';
    assert.equal(outboundPolicy().dailyLimit,100);
    assert.equal(outboundPolicy().followupLimit,5);
    process.env.OUTBOUND_FOLLOWUP_LIMIT='0';
    assert.equal(outboundPolicy().followupLimit,0);
    process.env.OUTBOUND_DAILY_LIMIT='1';
    process.env.OUTBOUND_ENABLED='1';
    assert.equal(canSendOutbound({to:'first@example.invalid'}).reason,'review_required');
    suppressDestination(' Suppressed@Example.invalid ');
    assert.equal(canSendOutbound({to:'suppressed@example.invalid',approved:true}).reason,'suppressed');
    assert.equal(canSendOutbound({to:'first@example.invalid',approved:true}).ok,true);
    recordOutboundSend({to:'first@example.invalid'});
    assert.equal(canSendOutbound({to:'FIRST@example.invalid',approved:true}).reason,'duplicate_destination');
    assert.equal(canSendOutbound({to:'second@example.invalid',approved:true}).reason,'daily_limit_reached');
  } finally {
    for (const key of keys) {
      if (before[key] === undefined) delete process.env[key];
      else process.env[key] = before[key];
    }
  }
});
