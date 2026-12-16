const {fixtures,encode,decode,mongo}=require('./io.cjs');
const clone=x=>mongo.BSON.EJSON.parse(encode(x));
const C=clone(fixtures.A),D=clone(fixtures.B);
for(const [i,bucket] of C.transactions.entries()){
    for(const [j,t] of bucket.transactions.entries()){
        if(j===0 && i===3) t.amount=14;
        t.price=String(t.symbol==='asset1'?100:1+(i+j)%3);
        t.total=String(t.amount*Number(t.price));
    }
}
// Break the repeated lowest-price pair and create a revenue cutoff tie.
C.sales[0].items[0].price=mongo.Decimal128.fromString('0.10');
C.sales[5].items[0].price=mongo.Decimal128.fromString('27');
C.movies[1].imdb.rating=1;
const receipt=D.sales.find(s=>s._id.toHexString().endsWith('01'));
receipt.items.push(clone(receipt.items[2]));
const copy=clone(receipt);
copy._id=new mongo.ObjectId('000000000000000000000099');
copy.items[2].price=mongo.Decimal128.fromString('19.950');
D.sales.reverse();
D.sales.unshift(copy);
D.transactions.reverse();
D.movies.reverse();
for(const b of D.transactions)for(const t of b.transactions)t.total=String(t.amount*Number(t.price));
module.exports={C,D};

C.sales[0].items[0].quantity=1;

