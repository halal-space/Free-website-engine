import {describe,it,expect} from 'vitest';
import {isVariantLocallyAvailable,isVariantOrderable,variantAvailabilityLabel} from '../../src/engine/product-variants';
import {parseStorefrontQuote,compareQuotes} from '../../src/engine/ui/checkout-logic';
import type {ProductVariant} from '../../src/engine/types';
const variant:ProductVariant={id:'fixture',sellingPriceMinor:100,optionValues:{},availability:'in_stock'};
const quote={status:'ready',currency:'USD',lineItems:[{productId:'fixture',quantity:1,unitPrice:100,lineTotalMinor:100}],subtotalMinor:100,discountMinor:0,shippingMinor:0,taxMode:'disabled',taxRateBps:0,taxMinor:0,totalMinor:100,deliveryReason:'pickup',inventoryTerms:{type:'local'}};
describe('RS03 buyer inventory contract',()=>{
 it('allows private local availability without fabricated quantity or threshold',()=>{
   expect(isVariantLocallyAvailable(variant)).toBe(true);expect(isVariantOrderable(variant)).toBe(true);expect(variantAvailabilityLabel(variant,true)).toBe('In stock');
   expect(isVariantOrderable({...variant,availability:undefined})).toBe(false);
 });
 it('supplier-only is orderable but not immediately in stock; estimate is shown',()=>{
   const backorder={...variant,availability:'available_to_order' as const,canBackorder:true,estimatedDeliveryDays:{min:5,max:8}};
   expect(isVariantOrderable(backorder)).toBe(true);expect(isVariantLocallyAvailable(backorder)).toBe(false);
   expect(variantAvailabilityLabel(backorder,true)).toContain('5–8 days');
 });
 it('detects stale estimate even with identical money; malformed terms fail closed',()=>{
   const base=parseStorefrontQuote(quote)!;
   const next=parseStorefrontQuote({...quote,inventoryTerms:{type:'backorder',minDays:5,maxDays:8}})!;
   expect(compareQuotes(base,next)).toEqual({equal:false,changes:['inventory / delivery estimate']});
   expect(compareQuotes(next,parseStorefrontQuote({...quote,inventoryTerms:{type:'backorder',minDays:6,maxDays:9}})!)).toMatchObject({equal:false});
   expect(parseStorefrontQuote({...quote,inventoryTerms:{type:'backorder',minDays:8,maxDays:5}})).toBeNull();
 });
});
