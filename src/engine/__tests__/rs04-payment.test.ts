import {describe,it,expect} from 'vitest';
import {parsePublicPaymentTerms,parseBuyerPaymentSummary} from '../ui/payment-logic';
import {parseStorefrontQuote,compareQuotes,buildQuoteFingerprint,buildCheckoutSignature} from '../ui/checkout-logic';
import {parsePublicOrderTracking} from '../ui/tracking-logic';
const terms={currency:'USD',acceptedTotalMinor:10000,amountDueNowMinor:3000,remainderDue:'on_delivery' as const,arrangement:'deposit_on_delivery' as const,method:'bank_transfer' as const};
const q={status:'ready' as const,currency:'USD',lineItems:[{productId:'synthetic',quantity:1,unitPrice:10000,lineTotalMinor:10000}],subtotalMinor:10000,discountMinor:0,shippingMinor:0,taxMode:'disabled' as const,taxRateBps:0,taxMinor:0,totalMinor:10000,deliveryReason:'pickup' as const,paymentTerms:terms};
describe('RS04H buyer payment terms contract',()=>{
 it('parses only valid deposit terms, rejects invalid totals/due and makes quote changes material',()=>{
  expect(parsePublicPaymentTerms(terms)).toEqual(terms);
  expect(parsePublicPaymentTerms({...terms,amountDueNowMinor:10001})).toBeNull();
  expect(parsePublicPaymentTerms({...terms,remainderDue:'before_dispatch'})).toBeNull();
  expect(parseStorefrontQuote({...q,paymentTerms:{...terms,acceptedTotalMinor:999}})).toBeNull();
  expect(parseStorefrontQuote(q)?.paymentTerms).toEqual(terms);
  expect(compareQuotes(q,{...q,paymentTerms:{...terms,amountDueNowMinor:5000}})).toEqual({equal:false,changes:['payment amount / due terms']});
  expect(buildQuoteFingerprint({items:q.lineItems,shippingMethod:'pickup',paymentMethod:'pod'})).not.toBe(buildQuoteFingerprint({items:q.lineItems,shippingMethod:'pickup',paymentMethod:'bank_transfer'}));
  const payload={items:q.lineItems,shippingMethod:'pickup' as const,paymentMethod:'bank_transfer' as const,customerName:'Synthetic',customerPhone:'+10000000000',acceptedQuote:q};
  expect(buildCheckoutSignature(payload)).not.toBe(buildCheckoutSignature({...payload,acceptedQuote:{...q,paymentTerms:{...terms,amountDueNowMinor:5000}}}));
 });
 it('projects verified balances only, not internal actor, proposal, proof or reference',()=>{
  const summary={legacyUnknown:false,paymentStatus:'partially_paid',reviewRequired:false,netReceivedMinor:3000,balanceMinor:7000,excessMinor:0,refundsMinor:0,depositGapMinor:0,stillRequiredBeforeDispatchMinor:0,collectionOnDeliveryMinor:7000,
   terms:{...terms,buyerConsent:'SECRET',policySnapshot:{internal:true}},actorId:'SECRET',proofId:'SECRET',externalReference:'SECRET'};
  const parsed=parseBuyerPaymentSummary(summary);expect(parsed).toMatchObject({netReceivedMinor:3000,balanceMinor:7000,collectionOnDeliveryMinor:7000});
  expect(JSON.stringify(parsed)).not.toContain('SECRET');
  const tracked=parsePublicOrderTracking({orderNumber:'SYNTH',fulfillmentStatus:'pending',paymentStatus:'partially_paid',currency:'USD',subtotalMinor:10000,totalMinor:10000,paymentSummary:summary,proof:'SECRET'});
  expect(tracked?.paymentSummary?.balanceMinor).toBe(7000);expect(JSON.stringify(tracked)).not.toContain('SECRET');
  expect(parseBuyerPaymentSummary({...summary,netReceivedMinor:null})).toBeNull();
  expect(parseBuyerPaymentSummary({legacyUnknown:true,paymentStatus:'paid',reviewRequired:true,netReceivedMinor:null,balanceMinor:null,terms:null})?.netReceivedMinor).toBeNull();
 });
});
