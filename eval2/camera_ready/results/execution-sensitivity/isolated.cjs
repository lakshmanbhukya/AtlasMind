const {fs,path,assert,mongo,datasets,encode} = require('./io.cjs');
const fixtures = require('./fixtures.cjs');
const {spawn} = require('node:child_process');
const {once} = require('node:events');
const {randomBytes} = require('node:crypto');
const {setTimeout:wait} = require('node:timers/promises');
const {tmpdir} = require('node:os');
const net = require('node:net');

module.exports = async function isolated(task) {
    const socket = net.createServer();
    socket.listen(0,'127.0.0.1');
    await once(socket,'listening');
    const port = socket.address().port;
    await new Promise(resolve=>socket.close(resolve));
    const tmp = fs.mkdtempDisposableSync(path.join(tmpdir(),'amb25b-'));
    const log = path.join(tmp.path,'mongo.log');
    const proc = spawn('mongod',['--bind_ip','127.0.0.1','--port',String(port),'--auth',
        '--dbpath',tmp.path,'--logpath',log,'--wiredTigerCacheSizeGB','0.25'],
        {windowsHide:true,stdio:'ignore'});
    const stopped = once(proc,'exit');
    const dbName = (fixture,dataset) => fixture+'_'+dataset;
    const client = auth => new mongo.MongoClient('mongodb://127.0.0.1:'+port,
        {directConnection:true,serverSelectionTimeoutMS:3000,auth});
    const credentials = username => ({username,password:randomBytes(32).toString('hex')});
    const owner = credentials('setup'), reader = credentials('reader');
    const bootstrap = client(), admin = client(owner), readonly = client(reader);
    try {
        for (let i=0;i<300;i++) {
            if (proc.exitCode !== null || i===299) throw Error('Local MongoDB startup failed '+proc.exitCode);
            if (fs.existsSync(log) && fs.readFileSync(log,'utf8').includes('Waiting for connections')) break;
            await wait(100);
        }
        await bootstrap.db('admin').command({createUser:owner.username,pwd:owner.password,roles:['root']});
        const roles = [];
        for (const [fixture,data] of Object.entries(fixtures)) {
            for (const [name,docs] of Object.entries(data)) {
                const db = dbName(fixture,datasets[name]);
                roles.push({role:'read',db});
                const collection = admin.db(db).collection(name);
                await collection.insertMany(docs);
                assert.equal(encode(await collection.find({}).toArray()),encode(docs));
            }
        }
        await admin.db('admin').command({createUser:reader.username,pwd:reader.password,roles});
        const info = await readonly.db('admin').command({connectionStatus:1});
        assert.deepEqual(info.authInfo.authenticatedUserRoles.map(r=>r.role),roles.map(r=>r.role));
        await task(async (fixture,dataset,collection,pipeline) =>
            readonly.db(dbName(fixture,dataset)).collection(collection)
                .aggregate(pipeline,{maxTimeMS:5000,allowDiskUse:false,promoteValues:false}).toArray());
    } finally {
        await readonly.close();
        await bootstrap.close();
        if (proc.exitCode===null) {
            await admin.db('admin').command({shutdown:1,force:true}).catch(()=>{});
            if (proc.exitCode===null) proc.kill();
        }
        await admin.close();
        await stopped;
        assert.equal(path.dirname(tmp.path),path.resolve(tmpdir()));
        tmp.remove();
    }
};

