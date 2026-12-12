"use strict";
const test=require('node:test');
const assert=require('node:assert/strict');
const Forms=require('../js/formats/pdf-forms.js');

test('PDF form values normalize without carrying actions or executable document data',()=>{
  const form=Forms.clean({name:'Name',value:'Alice',control:'text',action:'javascript:alert(1)',maxLength:5});
  assert.equal(form.name,'Name');assert.equal(form.action,undefined);
  const box={form};const deck={slides:[{texts:[box]}]};
  Forms.setValue(deck,box,'<script>');
  assert.equal(box.text,'<scri');assert.equal(box.html,'&lt;scri');
});

test('matching PDF widgets share values while radio choices stay mutually exclusive',()=>{
  const first={form:Forms.clean({name:'Pick',control:'radio',onValue:'A'})};
  const second={form:Forms.clean({name:'Pick',control:'radio',onValue:'B'})};
  const deck={slides:[{texts:[first]},{texts:[second]}]};
  Forms.setValue(deck,second,'B');
  assert.equal(first.form.checked,false);assert.equal(second.form.checked,true);
  assert.equal(second.text,'☒');
});

test('read-only fields cannot be modified and choice fields display their labels',()=>{
  const box={form:Forms.clean({name:'Read only',value:'fixed',readOnly:true})};
  Forms.setValue({slides:[{texts:[box]}]},box,'changed');
  assert.equal(box.form.value,'fixed');
  assert.equal(Forms.display(Forms.clean({control:'choice',value:'b',options:[null,42,{value:'b',label:'Blue'}]})),'Blue');
});
