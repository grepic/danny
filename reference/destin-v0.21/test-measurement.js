const assert=require('node:assert/strict');
const {classify,makeEvent}=require('./measurement-preview.js');
const checks=[
 ['https://fareharbor.com/embeds/book/alohapontoonrentals/?full-items=yes','booking_handoff_click','aloha'],
 ['https://fareharbor.com/embeds/book/doublefunwatersports-dockside/items/351504/?flow=no&full-items=yes','booking_handoff_click','double-fun'],
 ['https://fareharbor.com/embeds/book/fishingboatsdestin/?full-items=yes','booking_handoff_click','black-diamond'],
 ['tel:+18502693333','phone_click','aloha'],['tel:8506540005','phone_click','black-diamond'],['tel:+18509103636','phone_click','rent-boats'],
 ['mailto:destinmarine@gmail.com?subject=PRIVATE&body=SECRET','email_draft_open','rent-boats'],
 ['https://www.google.com/maps/search/?api=1&query=404+Harbor+Blvd','directions_click','unspecified'],
 ['https://marinacafe.com/','dining_referral_click','marina-cafe'],
 ['https://fareharbor.com.evil.example/embeds/book/alohapontoonrentals/',null],
 ['https://fareharbor.com/embeds/book/unknown/',null],['mailto:other@example.com?body=private',null],['javascript:alert(1)',null],['https://fareharbor.com:4430/embeds/book/alohapontoonrentals/',null],['https://fareharbor.com@evil.example/embeds/book/alohapontoonrentals/',null],
];
for(const [url,event,operator] of checks){assert.deepEqual(classify(url),event?{event,operator}:null);}
assert.deepEqual(makeEvent(checks[6][0],'rent-boats','contact'),{event:'email_draft_open',brand:'rent-boats',page:'contact',operator:'rent-boats'});
assert.equal(makeEvent(checks[0][0],'bad','index'),null);assert.equal(makeEvent(checks[0][0],'aloha','private?email=user'),null);
console.log('18 classifier and privacy assertions passed');
