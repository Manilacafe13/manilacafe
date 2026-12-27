import {menuGross,splitGross} from "../utils/menuPricing.js";
export function catalogPatch(body){
 const {name,description,category,priceIncludingVat,preparationMinutes,archived,expectedUpdatedAt}=body||{};
 if(typeof name!=="string"||!name.trim()||name.trim().length>100||typeof description!=="string"||!description.trim()||description.length>1000||typeof category!=="string"||!category.trim()||category.length>100||!Number.isInteger(priceIncludingVat)||priceIncludingVat<1||priceIncludingVat>100000||!Number.isInteger(preparationMinutes)||preparationMinutes<0||preparationMinutes>720||typeof archived!=="boolean"||typeof expectedUpdatedAt!=="string"||!Number.isFinite(Date.parse(expectedUpdatedAt)))return null;
 const price=splitGross(priceIncludingVat).net;if(menuGross(price)!==priceIncludingVat)return null;
 return {expectedUpdatedAt:new Date(expectedUpdatedAt),data:{name:name.trim(),description:description.trim(),category:category.trim(),price,preparationMinutes,archived}};
}
