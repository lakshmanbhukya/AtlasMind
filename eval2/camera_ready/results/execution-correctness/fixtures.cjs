const { ObjectId, Decimal128 } = require('../../../../server/node_modules/mongodb');
const id = n => new ObjectId(n.toString(16).padStart(24,'0'));
const item = (name, price, quantity, ...tags) =>
    ({name, price:Decimal128.fromString(String(price)), quantity, tags});

function make(v) {
    const sales = [];
    function sale(ms, age, gender, satisfaction, storeLocation, couponUsed, purchaseMethod, items) {
        sales.push({_id:id(1+sales.length), saleDate:new Date(Date.UTC(2015,2,23)+ms),
            customer:{age,gender,satisfaction,email:'buyer'+sales.length+'@example.invalid'},
            storeLocation,couponUsed,purchaseMethod,items});
    }
    sale(0,42,'M',4,'Denver',true,'Online',[
        item('pens',1,31,'school'),item('notepads',2,2),item('envelopes','19.95',8),
        item('printer paper','40.01',1,'travel'),item('backpack',55,7),item('binder',3,1)]);
    sale(86400000,24,'M',2,'Denver',false,'Online',[
        item('envelopes',1,1),item('backpack','19.95',8),item('pens',1,4)]);
    sale(86399999,42,'F',4,'Seattle',true,'In store',[item('printer paper','40.01',1)]);
    sale(-1,30,'F',3,'Austin',false,'In store',[item('pens',2,1),item('camera',99,1)]);
    sale(3600000,34,'F',5,'Boston',true,'Online',[item('binder',4,1),item('notepads',2,1)]);
    for (let i=0;i<10;i++) {
        sale(86400000*(i+2),20+i,'M',3,'Boston',false,'In store',[
            item('sku'+i, i+5, i+2),item('clips','0.50',1)]);
    }
    if (v) {
        sale(5000,42,'M',4,'Denver',true,'Online',[
            item('pens',2,1,'travel'),item('notepads',3,1,'school'),item('binder',150,1),
            item('backpack',20,55),item('envelopes','19.95',8),item('printer paper','40.01',1),
            item('sku9',80,32),item('clips','0.25',1)]);
        sales.reverse();
    }
    const transactions = Array.from({length:7},(_,i) => {
        const trade = (symbol,amount) => ({symbol,amount,date:new Date(Date.UTC(2014,i,1)),
            transaction_code:i%2?'buy':'sell',price:'3.50',total:String(amount*3.5)});
        return {_id:id(100+i), account_id:200+i, transaction_count:3, transactions:[
            trade('asset'+i,10+i),trade('asset'+(7+i),20+i),trade('asset0',v?1:7)]};
    });
    if (v) transactions[2].transactions[0].amount=50;
    const movies = Array.from({length:15},(_,i) => ({_id:id(300+i),title:'Title '+i,
        type:i?'movie':'series',imdb:{rating:i===14?'':i===0?10:v?i/2:10-i/2,votes:i+1},
        awards:{wins:i===7?100:0}}));
    return {sales,transactions,movies};
}
module.exports = { A:make(0), B:make(1) };
