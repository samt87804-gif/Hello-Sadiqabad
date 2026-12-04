import test from 'node:test';
import assert from 'node:assert/strict';
import { buildOfferJsonLd, buildOfferSeoMetadata, safeOfferImageUrl, serializeOfferJsonLd } from './offerSeo';
const offer = {
 slug:'winter-discount-a1b2c3d4',title:'Winter Discount',description:'Verified seasonal offer.',
 valid_from:'2026-12-01',valid_to:'2026-12-31',image_url:'https://media.hellosadiqabad.com/businesses/offer.webp',
 business:{name_en:'Sample Store',slug:'sample-store',cover_url:null,logo_url:null},
 products:[{name_en:'Soap',slug:'soap-a1b2c3d4'}],
};
test('offer metadata uses canonical URL and approved image',()=>{
 const meta=buildOfferSeoMetadata(offer);
 assert.equal(meta.canonicalUrl,'https://hellosadiqabad.com/offer/winter-discount-a1b2c3d4');
 assert.equal(meta.image,offer.image_url);
 assert.match(meta.title,/Winter Discount/);
});
test('owner-approved metadata wins and unsafe images are rejected',()=>{
 const meta=buildOfferSeoMetadata({...offer,meta_title_en:'Approved title',meta_description_en:'Approved description',image_url:'http://unsafe.test/x.jpg'});
 assert.match(meta.title,/^Approved title/); assert.equal(meta.description,'Approved description');
 assert.equal(safeOfferImageUrl('javascript:alert(1)'),null);
});
test('Offer JSON-LD includes validity, seller, linked products and no invented price',()=>{
 const graph=buildOfferJsonLd(offer)['@graph'] as Array<Record<string,unknown>>;
 assert.equal(graph[0]['@type'],'Offer'); assert.equal(graph[0].validThrough,'2026-12-31');
 assert.equal(graph[0].price,undefined);
 assert.equal((graph[0].itemOffered as Array<Record<string,unknown>>)[0].url,'https://hellosadiqabad.com/product/soap-a1b2c3d4');
 assert.match(serializeOfferJsonLd({'value':'<script>'}),/\\u003c/);
});
