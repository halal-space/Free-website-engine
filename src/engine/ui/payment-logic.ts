export type PublicPaymentTerms={currency:string;acceptedTotalMinor:number;amountDueNowMinor:number;remainderDue:'before_dispatch'|'on_delivery';arrangement:'full_prepay'|'full_pod'|'deposit_before_dispatch'|'deposit_on_delivery';method:'bank_transfer'|'gateway'|'pod'};
export type BuyerPaymentSummary={legacyUnknown:boolean;paymentStatus:string;netReceivedMinor:number|null;balanceMinor:number|null;excessMinor:number|null;refundsMinor:number|null;depositGapMinor:number|null;stillRequiredBeforeDispatchMinor:number|null;collectionOnDeliveryMinor:number|null;reviewRequired:boolean;terms:PublicPaymentTerms|null};
function record(value:unknown):value is Record<string,unknown>{return value!==null&&typeof value==='object'&&!Array.isArray(value);}
function minor(value:unknown):number|null{return typeof value==='number'&&Number.isSafeInteger(value)&&value>=0?value:null;}
export function parsePublicPaymentTerms(value:unknown):PublicPaymentTerms|null{
 if(!record(value))return null;
 const currency=typeof value.currency==='string'&&/^[A-Z]{3}$/.test(value.currency)?value.currency:null;
 const total=minor(value.acceptedTotalMinor),due=minor(value.amountDueNowMinor);
 const arrangement=value.arrangement,method=value.method,remainder=value.remainderDue;
 if(!currency||total===null||due===null||due>total||!['bank_transfer','gateway','pod'].includes(String(method)))return null;
 const valid=arrangement==='full_pod'?method==='pod'&&due===0&&remainder==='on_delivery':arrangement==='full_prepay'?method!=='pod'&&due===total&&remainder==='before_dispatch':
   (arrangement==='deposit_before_dispatch'||arrangement==='deposit_on_delivery')&&method!=='pod'&&due>0&&due<total&&remainder===(arrangement==='deposit_on_delivery'?'on_delivery':'before_dispatch');
 if(!valid)return null;
 return {currency,acceptedTotalMinor:total,amountDueNowMinor:due,remainderDue:remainder as PublicPaymentTerms['remainderDue'],arrangement:arrangement as PublicPaymentTerms['arrangement'],method:method as PublicPaymentTerms['method']};
}
export function parseBuyerPaymentSummary(value:unknown):BuyerPaymentSummary|null{
 if(!record(value)||typeof value.legacyUnknown!=='boolean'||typeof value.reviewRequired!=='boolean'||typeof value.paymentStatus!=='string')return null;
 const amounts={netReceivedMinor:minor(value.netReceivedMinor),balanceMinor:minor(value.balanceMinor),excessMinor:minor(value.excessMinor),refundsMinor:minor(value.refundsMinor),depositGapMinor:minor(value.depositGapMinor),stillRequiredBeforeDispatchMinor:minor(value.stillRequiredBeforeDispatchMinor),collectionOnDeliveryMinor:minor(value.collectionOnDeliveryMinor)};
 const terms=parsePublicPaymentTerms(value.terms);
 if(!value.legacyUnknown&&(!terms||Object.values(amounts).some(a=>a===null)))return null;
 // Select safe fields only; never spread raw consent, proof, internal IDs or references.
 return {legacyUnknown:value.legacyUnknown,paymentStatus:value.paymentStatus,reviewRequired:value.reviewRequired,...amounts,terms};
}
