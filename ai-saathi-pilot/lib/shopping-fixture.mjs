import {discoverFixture} from './marketplace-discovery-fixture.mjs';
import {prepareFixtureCart} from './marketplace-cart-fixture.mjs';
// Server-side synthetic catalogue only. Never accepts catalogue prices from chat.
const vendors=[{id:'demo-a',name:'Demo Grocery A',fixture:true,eligible:true,distance_km:1},{id:'demo-b',name:'Demo Grocery B',fixture:true,eligible:true,distance_km:2}];
const products=[{id:'rice',vendor_id:'demo-a',name:'Rice',price:60,stock:10,active:true,fixture:true},{id:'oil',vendor_id:'demo-b',name:'Mustard oil',price:120,stock:5,active:true,fixture:true}];
export function shoppingFixture({queries,selections}){
 if(!Array.isArray(queries)||!queries.length||queries.length>10)throw new Error('invalid_queries');
 const results=queries.flatMap(query=>discoverFixture({query,products,vendors}).results);
 const discovery={mode:'synthetic-fixture',orderable:false,results};
 return {discovery,cart:selections===undefined?null:prepareFixtureCart(discovery,selections)};
}
