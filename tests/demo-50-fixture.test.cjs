const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

test('the isolated 50-rabbit demo has unique numbered IDs, cages and linked farm records',()=>{
  const data=JSON.parse(fs.readFileSync('test-data/herd-50-demo.json','utf8'));
  assert.equal(data.rabbits.length,50);
  assert.equal(new Set(data.rabbits.map(r=>r.id)).size,50);
  assert.ok(data.rabbits.every(r=>/^[MFB]\\d{3}$/.test(r.id)));
  assert.ok(data.rabbits.every(r=>/^C\\d+$/.test(r.cage)));
  assert.equal(data.matings.length,11);
  assert.equal(data.litters.length,6);
  assert.equal(data.expenses.length,8);
  assert.equal(data.sales.length,9);
  for(const mating of data.matings){
    assert.ok(data.rabbits.some(r=>r.id===mating.female&&r.sex==='أنثى'));
    assert.ok(data.rabbits.some(r=>r.id===mating.male&&r.sex==='ذكر'));
  }
  for(const litter of data.litters){
    assert.ok(data.rabbits.some(r=>r.id===litter.mother&&r.sex==='أنثى'));
    assert.ok(data.rabbits.some(r=>r.id===litter.father&&r.sex==='ذكر'));
  }
  for(const sale of data.sales)for(const id of sale.rabbitIds||[])assert.ok(data.rabbits.some(r=>r.id===id));
});
