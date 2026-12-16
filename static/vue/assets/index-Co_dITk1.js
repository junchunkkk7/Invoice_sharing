(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))n(e);new MutationObserver(e=>{for(let t of e)if(t.type===`childList`)for(let e of t.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&n(e)}).observe(document,{childList:!0,subtree:!0});function t(e){let t={};return e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t}function n(e){if(e.ep)return;e.ep=!0;let n=t(e);fetch(e.href,n)}})();function e(e){let t=Object.create(null);for(let n of e.split(`,`))t[n]=1;return e=>e in t}var t={},n=[],r=()=>{},i=()=>!1,a=e=>e.charCodeAt(0)===111&&e.charCodeAt(1)===110&&(e.charCodeAt(2)>122||e.charCodeAt(2)<97),o=e=>e.startsWith(`onUpdate:`),s=Object.assign,c=(e,t)=>{let n=e.indexOf(t);n>-1&&e.splice(n,1)},l=Object.prototype.hasOwnProperty,u=(e,t)=>l.call(e,t),d=Array.isArray,f=e=>x(e)===`[object Map]`,p=e=>x(e)===`[object Set]`,m=e=>x(e)===`[object Date]`,h=e=>typeof e==`function`,g=e=>typeof e==`string`,_=e=>typeof e==`symbol`,v=e=>typeof e==`object`&&!!e,y=e=>(v(e)||h(e))&&h(e.then)&&h(e.catch),b=Object.prototype.toString,x=e=>b.call(e),S=e=>x(e).slice(8,-1),C=e=>x(e)===`[object Object]`,w=e=>g(e)&&e!==`NaN`&&e[0]!==`-`&&``+parseInt(e,10)===e,T=e(`,key,ref,ref_for,ref_key,onVnodeBeforeMount,onVnodeMounted,onVnodeBeforeUpdate,onVnodeUpdated,onVnodeBeforeUnmount,onVnodeUnmounted`),ee=1e4,te=e=>{let t=Object.create(null),n=0;return(r=>{let i=t[r];return i===void 0?(++n>ee&&(t=Object.create(null),n=1),t[r]=e(r)):i})},ne=/-\w/g,E=te(e=>e.replace(ne,e=>e.slice(1).toUpperCase())),re=/\B([A-Z])/g,D=te(e=>e.replace(re,`-$1`).toLowerCase()),ie=te(e=>e.charAt(0).toUpperCase()+e.slice(1)),ae=te(e=>e?`on${ie(e)}`:``),O=(e,t)=>!Object.is(e,t),k=(e,...t)=>{for(let n=0;n<e.length;n++)e[n](...t)},oe=(e,t,n,r=!1)=>{Object.defineProperty(e,t,{configurable:!0,enumerable:!1,writable:r,value:n})},se=e=>{let t=parseFloat(e);return isNaN(t)?e:t},ce,le=()=>ce||=typeof globalThis<`u`?globalThis:typeof self<`u`?self:typeof window<`u`?window:typeof global<`u`?global:{};function ue(e){if(d(e)){let t={};for(let n=0;n<e.length;n++){let r=e[n],i=g(r)?A(r):ue(r);if(i)for(let e in i)t[e]=i[e]}return t}if(g(e)||v(e))return e}var de=/;(?![^(]*\))/g,fe=/:([^]+)/,pe=/"(?:[^"\\]|\\[^])*"|'(?:[^'\\]|\\[^])*'|\\[^]|\/\*[^]*?\*\//g;function A(e){let t={};return e.replace(pe,e=>e.startsWith(`/*`)?``:e).split(de).forEach(e=>{if(e){let n=e.split(fe);n.length>1&&(t[n[0].trim()]=n[1].trim())}}),t}function me(e){let t=``;if(g(e))t=e;else if(d(e))for(let n=0;n<e.length;n++){let r=me(e[n]);r&&(t+=r+` `)}else if(v(e))for(let n in e)e[n]&&(t+=n+` `);return t.trim()}var he=`itemscope,allowfullscreen,disablepictureinpicture,disableremoteplayback,formnovalidate,ismap,nomodule,novalidate,playsinline,readonly`,ge=e(he);he+``;function _e(e){return!!e||e===``}function ve(e,t,n){if(e.length!==t.length)return!1;let r=!0;for(let i=0;r&&i<e.length;i++)r=Se(e[i],t[i],n);return r}function ye(e,t,n){if(e.size!==t.size)return!1;let r=Array.from(t),i=new Uint8Array(r.length);for(let t of e){let e=-1;for(let a=0;a<r.length;a++)if(!i[a]&&Se(t,r[a],n)){e=a;break}if(e<0)return!1;i[e]=1}return!0}function be(e,t,n){let r=f(e),i=f(t);if(r||i||(r=p(e),i=p(t),r||i))return r&&i?ye(e,t,n):!1;if(Object.keys(e).length!==Object.keys(t).length)return!1;for(let r in e){let i=u(e,r),a=u(t,r);if(i&&!a||!i&&a||!Se(e[r],t[r],n))return!1}return Ce(e)===Ce(t)}function xe(e,t,n,r){n||=[new Map,new Map];let[i,a]=n;if(i.has(e)||a.has(t))return i.get(e)===t&&a.get(t)===e;i.set(e,t),a.set(t,e);let o=r(e,t,n);return i.delete(e),a.delete(t),o}function Se(e,t,n){if(e===t)return!0;let r=m(e),i=m(t);return r||i?r&&i?e.getTime()===t.getTime():!1:(r=_(e),i=_(t),r||i?e===t:(r=d(e),i=d(t),r||i?r&&i?xe(e,t,n,ve):!1:(r=v(e),i=v(t),r||i?!r||!i?!1:xe(e,t,n,be):String(e)===String(t))))}function Ce(e){return Object.getPrototypeOf(e)===null&&e[Symbol.toPrimitive]==null&&typeof e.toString!=`function`&&typeof e.valueOf!=`function`?x(e):String(e)}var j,we=class{constructor(e=!1){this.detached=e,this._active=!0,this._on=0,this.effects=[],this.cleanups=[],this._isPaused=!1,this._warnOnRun=!0,this.__v_skip=!0,!e&&j&&(j.active?(this.parent=j,this.index=(j.scopes||(j.scopes=[])).push(this)-1):(this._active=!1,this._warnOnRun=!1))}get active(){return this._active}pause(){if(this._active){this._isPaused=!0;let e,t;if(this.scopes){let n=this.scopes.slice();for(e=0,t=n.length;e<t;e++)n[e].pause()}for(e=0,t=this.effects.length;e<t;e++)this.effects[e].pause()}}resume(){if(this._active&&this._isPaused){this._isPaused=!1;let e,t;if(this.scopes){let n=this.scopes.slice();for(e=0,t=n.length;e<t;e++)n[e].resume()}let n=this.effects.slice();for(e=0,t=n.length;e<t;e++)n[e].resume()}}run(e){if(this._active){let t=j;try{return j=this,e()}finally{j=t}}}on(){++this._on===1&&(this.prevScope=j,j=this)}off(){if(this._on>0&&--this._on===0){if(j===this)j=this.prevScope;else{let e=j;for(;e;){if(e.prevScope===this){e.prevScope=this.prevScope;break}e=e.prevScope}}this.prevScope=void 0}}stop(e){if(this._active){this._active=!1;let t,n;for(t=0,n=this.effects.length;t<n;t++)this.effects[t].stop();for(this.effects.length=0,t=0,n=this.cleanups.length;t<n;t++)this.cleanups[t]();if(this.cleanups.length=0,this.scopes){let e=this.scopes.slice();for(t=0,n=e.length;t<n;t++)e[t].stop(!0);this.scopes.length=0}if(!this.detached&&this.parent&&!e){let e=this.parent.scopes.pop();e&&e!==this&&(this.parent.scopes[this.index]=e,e.index=this.index)}this.parent=void 0}}};function Te(){return j}function Ee(e,t=!1){j&&(j.active?j.cleanups.push(e):e())}var M,De=new WeakSet,Oe=class{constructor(e){this.fn=e,this.deps=void 0,this.depsTail=void 0,this.flags=5,this.next=void 0,this.cleanup=void 0,this.scheduler=void 0,j&&(j.active?j.effects.push(this):this.flags&=-2)}pause(){this.flags|=64}resume(){this.flags&64&&(this.flags&=-65,De.has(this)&&(De.delete(this),this.trigger()))}notify(){this.flags&2&&!(this.flags&32)||this.flags&8||Me(this)}run(){if(!(this.flags&1))return this.fn();this.flags|=2,Ge(this),Fe(this);let e=M,t=Ve;M=this,Ve=!0;try{return this.fn()}finally{Ie(this),M=e,Ve=t,this.flags&=-3}}stop(){if(this.flags&1){for(let e=this.deps;e;e=e.nextDep)ze(e);this.deps=this.depsTail=void 0,Ge(this),this.onStop&&this.onStop(),this.flags&=-2}}trigger(){this.flags&64?De.add(this):this.scheduler?this.scheduler():this.runIfDirty()}runIfDirty(){Le(this)&&this.run()}get dirty(){return Le(this)}},ke=0,Ae,je;function Me(e,t=!1){e.flags|=8,t?(e.next=je,je=e):(e.next=Ae,Ae=e)}function Ne(){ke++}function Pe(){if(--ke>0)return;if(je){let e=je;for(je=void 0;e;){let t=e.next;e.next=void 0,e.flags&=-9,e=t}}let e;for(;Ae;){let t=Ae;for(Ae=void 0;t;){let n=t.next;if(t.next=void 0,t.flags&=-9,t.flags&1)try{t.trigger()}catch(t){e||=t}t=n}}if(e)throw e}function Fe(e){for(let t=e.deps;t;t=t.nextDep)t.version=-1,t.prevActiveLink=t.dep.activeLink,t.dep.activeLink=t}function Ie(e){let t,n=e.depsTail,r=n;for(;r;){let e=r.prevDep;r.version===-1?(r===n&&(n=e),ze(r),Be(r)):t=r,r.dep.activeLink=r.prevActiveLink,r.prevActiveLink=void 0,r=e}e.deps=t,e.depsTail=n}function Le(e){for(let t=e.deps;t;t=t.nextDep)if(t.dep.version!==t.version||t.dep.computed&&(Re(t.dep.computed)||t.dep.version!==t.version))return!0;return!!e._dirty}function Re(e){if(e.flags&4&&!(e.flags&16)||(e.flags&=-17,e.globalVersion===Ke)||(e.globalVersion=Ke,!e.isSSR&&e.flags&128&&(!e.deps&&!e._dirty||!Le(e))))return;e.flags|=2;let t=e.dep,n=M,r=Ve;M=e,Ve=!0;try{Fe(e);let n=e.fn(e._value);(t.version===0||O(n,e._value))&&(e.flags|=128,e._value=n,t.version++)}catch(e){throw t.version++,e}finally{M=n,Ve=r,Ie(e),e.flags&=-3}}function ze(e,t=!1){let{dep:n,prevSub:r,nextSub:i}=e;if(r&&(r.nextSub=i,e.prevSub=void 0),i&&(i.prevSub=r,e.nextSub=void 0),n.subs===e&&(n.subs=r,!r&&n.computed)){n.computed.flags&=-5;for(let e=n.computed.deps;e;e=e.nextDep)ze(e,!0)}!t&&!--n.sc&&n.map&&n.map.delete(n.key)}function Be(e){let{prevDep:t,nextDep:n}=e;t&&(t.nextDep=n,e.prevDep=void 0),n&&(n.prevDep=t,e.nextDep=void 0)}var Ve=!0,He=[];function Ue(){He.push(Ve),Ve=!1}function We(){let e=He.pop();Ve=e===void 0||e}function Ge(e){let{cleanup:t}=e;if(e.cleanup=void 0,t){let e=M;M=void 0;try{t()}finally{M=e}}}var Ke=0,qe=class{constructor(e,t){this.sub=e,this.dep=t,this.version=t.version,this.nextDep=this.prevDep=this.nextSub=this.prevSub=this.prevActiveLink=void 0}},Je=class{constructor(e){this.computed=e,this.version=0,this.activeLink=void 0,this.subs=void 0,this.map=void 0,this.key=void 0,this.sc=0,this.__v_skip=!0}track(e){if(!M||!Ve||M===this.computed)return;let t=this.activeLink;if(t===void 0||t.sub!==M)t=this.activeLink=new qe(M,this),M.deps?(t.prevDep=M.depsTail,M.depsTail.nextDep=t,M.depsTail=t):M.deps=M.depsTail=t,Ye(t);else if(t.version===-1&&(t.version=this.version,t.nextDep)){let e=t.nextDep;e.prevDep=t.prevDep,t.prevDep&&(t.prevDep.nextDep=e),t.prevDep=M.depsTail,t.nextDep=void 0,M.depsTail.nextDep=t,M.depsTail=t,M.deps===t&&(M.deps=e)}return t}trigger(e){this.version++,Ke++,this.notify(e)}notify(e){Ne();try{for(let e=this.subs;e;e=e.prevSub)e.sub.notify()&&e.sub.dep.notify()}finally{Pe()}}};function Ye(e){if(e.dep.sc++,e.sub.flags&4){let t=e.dep.computed;if(t&&!e.dep.subs){t.flags|=20;for(let e=t.deps;e;e=e.nextDep)Ye(e)}let n=e.dep.subs;n!==e&&(e.prevSub=n,n&&(n.nextSub=e)),e.dep.subs=e}}var Xe=new WeakMap,Ze=Symbol(``),Qe=Symbol(``),$e=Symbol(``);function N(e,t,n){if(Ve&&M){let t=Xe.get(e);t||Xe.set(e,t=new Map);let r=t.get(n);r||(t.set(n,r=new Je),r.map=t,r.key=n),r.track()}}function et(e,t,n,r,i,a){let o=Xe.get(e);if(!o){Ke++;return}let s=e=>{e&&e.trigger()};if(Ne(),t===`clear`)o.forEach(s);else{let i=d(e),a=i&&w(n);if(i&&n===`length`){let e=Number(r);o.forEach((t,n)=>{(n===`length`||n===$e||!_(n)&&n>=e)&&s(t)})}else switch((n!==void 0||o.has(void 0))&&s(o.get(n)),a&&s(o.get($e)),t){case`add`:i?a&&s(o.get(`length`)):(s(o.get(Ze)),f(e)&&s(o.get(Qe)));break;case`delete`:i||(s(o.get(Ze)),f(e)&&s(o.get(Qe)));break;case`set`:f(e)&&s(o.get(Ze))}}Pe()}function tt(e){let t=F(e);return t===e||(N(t,`iterate`,$e),P(e))?t:Vt(e)?Bt(e)?t.map(e=>Wt(I(e))):t.map(Wt):t.map(I)}function nt(e){return N(e=F(e),`iterate`,$e),e}var rt=e=>Wt(I(e));function it(e){return Vt(e)?Bt(e)?rt:Wt:I}var at={__proto__:null,[Symbol.iterator](){return ot(this,Symbol.iterator,it(this))},concat(...e){return tt(this).concat(...e.map(e=>d(e)?tt(e):e))},entries(){let e=it(this);return ot(this,`entries`,t=>(t[1]=e(t[1]),t))},every(e,t){return lt(this,`every`,e,t,void 0,arguments)},filter(e,t){return lt(this,`filter`,e,t,e=>e.map(it(this)),arguments)},find(e,t){return lt(this,`find`,e,t,e=>it(this)(e),arguments)},findIndex(e,t){return lt(this,`findIndex`,e,t,void 0,arguments)},findLast(e,t){return lt(this,`findLast`,e,t,e=>it(this)(e),arguments)},findLastIndex(e,t){return lt(this,`findLastIndex`,e,t,void 0,arguments)},forEach(e,t){return lt(this,`forEach`,e,t,void 0,arguments)},includes(...e){return dt(this,`includes`,e)},indexOf(...e){return dt(this,`indexOf`,e)},join(e){return tt(this).join(e)},lastIndexOf(...e){return dt(this,`lastIndexOf`,e)},map(e,t){return lt(this,`map`,e,t,void 0,arguments)},pop(){return ft(this,`pop`)},push(...e){return ft(this,`push`,e)},reduce(e,...t){return ut(this,`reduce`,e,t)},reduceRight(e,...t){return ut(this,`reduceRight`,e,t)},shift(){return ft(this,`shift`)},some(e,t){return lt(this,`some`,e,t,void 0,arguments)},splice(...e){return ft(this,`splice`,e)},toReversed(){return tt(this).toReversed()},toSorted(e){return tt(this).toSorted(e)},toSpliced(...e){return tt(this).toSpliced(...e)},unshift(...e){return ft(this,`unshift`,e)},values(){return ot(this,`values`,it(this))}};function ot(e,t,n){let r=nt(e),i=r[t],a=i.call(r);if(r!==e&&!P(e)){if(a[Symbol.toStringTag]===`Array Iterator`){let e=Object.create(Object.getPrototypeOf(a));return e.next=()=>st(a.next(),n),i!==ct[t]&&Object.defineProperties(e,{return:{get(){let e=a.return;return typeof e==`function`?e.bind(a):e}},throw:{get(){let e=a.throw;return typeof e==`function`?e.bind(a):e}}}),e}a._next=a.next,a.next=()=>st(a._next(),n)}return a}function st(e,t){return e.done||(e.value=t(e.value)),e}var ct=Array.prototype;function lt(e,t,n,r,i,a){let o=nt(e),s=o!==e&&!P(e),c=o[t];if(c!==ct[t]){let t=c.apply(e,a);return s?I(t):t}let l=n;if(o!==e){if(s){let t=it(e);l=function(r,i){return n.call(this,t(r),i,e)}}else n.length>2&&(l=function(t,r){return n.call(this,t,r,e)})}let u=c.call(o,l,r);return s&&i?i(u):u}function ut(e,t,n,r){let i=nt(e),a=i!==e&&!P(e),o=n,s=!1;if(i!==e){if(a){let t=it(e);s=r.length===0,o=function(r,i,a){return s&&(s=!1,r=t(r)),n.call(this,r,t(i),a,e)}}else n.length>3&&(o=function(t,r,i){return n.call(this,t,r,i,e)})}let c=i[t](o,...r);return s?it(e)(c):c}function dt(e,t,n){let r=F(e);N(r,`iterate`,$e);let i=r[t](...n);return(i===-1||i===!1)&&Ht(n[0])?(n[0]=F(n[0]),r[t](...n)):i}function ft(e,t,n=[]){Ue(),Ne();let r=F(e)[t].apply(e,n);return Pe(),We(),r}var pt=e(`__proto__,__v_isRef,__isVue`),mt=new Set(Object.getOwnPropertyNames(Symbol).filter(e=>e!==`arguments`&&e!==`caller`).map(e=>Symbol[e]).filter(_));function ht(e){_(e)||(e=String(e));let t=F(this);return N(t,`has`,e),t.hasOwnProperty(e)}var gt=class{constructor(e=!1,t=!1){this._isReadonly=e,this._isShallow=t}get(e,t,n){if(t===`__v_skip`)return e.__v_skip;let r=this._isReadonly,i=this._isShallow;if(t===`__v_isReactive`)return!r;if(t===`__v_isReadonly`)return r;if(t===`__v_isShallow`)return i;if(t===`__v_raw`)return n===(r?i?Pt:Nt:i?Mt:jt).get(e)||Object.getPrototypeOf(e)===Object.getPrototypeOf(n)?e:void 0;let a=d(e);if(!r){let e;if(a&&(e=at[t]))return e;if(t===`hasOwnProperty`)return ht}let o=Reflect.get(e,t,L(e)?e:n);if((_(t)?mt.has(t):pt(t))||(r||N(e,`get`,t),i))return o;if(L(o)){let e=a&&w(t)?o:o.value;return r&&v(e)?Rt(e):e}return v(o)?r?Rt(o):It(o):o}},_t=class extends gt{constructor(e=!1){super(!1,e)}set(e,t,n,r){let i=e[t],a=d(e)&&w(t);if(!this._isShallow){let e=Vt(i);if(!P(n)&&!Vt(n)&&(i=F(i),n=F(n)),!a&&L(i)&&!L(n))return e||(i.value=n),!0}let o=a?Number(t)<e.length:u(e,t),s=Reflect.set(e,t,n,L(e)?e:r);return e===F(r)&&s&&(o?O(n,i)&&et(e,`set`,t,n,i):et(e,`add`,t,n)),s}deleteProperty(e,t){let n=u(e,t),r=e[t],i=Reflect.deleteProperty(e,t);return i&&n&&et(e,`delete`,t,void 0,r),i}has(e,t){let n=Reflect.has(e,t);return _(t)&&mt.has(t)||N(e,`has`,t),n}ownKeys(e){return N(e,`iterate`,d(e)?`length`:Ze),Reflect.ownKeys(e)}},vt=class extends gt{constructor(e=!1){super(!0,e)}set(e,t){return!0}deleteProperty(e,t){return!0}},yt=new _t,bt=new vt,xt=new _t(!0),St=e=>e,Ct=e=>Reflect.getPrototypeOf(e);function wt(e,t,n){return function(...r){let i=this.__v_raw,a=F(i),o=f(a),c=e===`entries`||e===Symbol.iterator&&o,l=e===`keys`&&o,u=i[e](...r),d=n?St:t?Wt:I;return!t&&N(a,`iterate`,l?Qe:Ze),s(Object.create(u),{next(){let{value:e,done:t}=u.next();return t?{value:e,done:t}:{value:c?[d(e[0]),d(e[1])]:d(e),done:t}}})}}function Tt(e){return function(...t){return e===`delete`?!1:e===`clear`?void 0:this}}function Et(e,t){let n={get(n){let r=this.__v_raw,i=F(r),a=F(n);e||(O(n,a)&&N(i,`get`,n),N(i,`get`,a));let{has:o}=Ct(i),s=t?St:e?Wt:I;if(o.call(i,n))return s(r.get(n));if(o.call(i,a))return s(r.get(a));r!==i&&r.get(n)},get size(){let t=this.__v_raw;return!e&&N(F(t),`iterate`,Ze),t.size},has(t){let n=this.__v_raw,r=F(n),i=F(t);return e||(O(t,i)&&N(r,`has`,t),N(r,`has`,i)),t===i?n.has(t):n.has(t)||n.has(i)},forEach(n,r){let i=this,a=i.__v_raw,o=F(a),s=t?St:e?Wt:I;return!e&&N(o,`iterate`,Ze),a.forEach((e,t)=>n.call(r,s(e),s(t),i))}};return s(n,e?{add:Tt(`add`),set:Tt(`set`),delete:Tt(`delete`),clear:Tt(`clear`)}:{add(e){let n=F(this),r=Ct(n),i=F(e),a=!t&&!P(e)&&!Vt(e)?i:e;return r.has.call(n,a)||O(e,a)&&r.has.call(n,e)||O(i,a)&&r.has.call(n,i)||(n.add(a),et(n,`add`,a,a)),this},set(e,n){t||P(n)||Vt(n)||(n=F(n));let r=F(this),{has:i,get:a}=Ct(r),o=i.call(r,e);o||=(e=F(e),i.call(r,e));let s=a.call(r,e);return r.set(e,n),o?O(n,s)&&et(r,`set`,e,n,s):et(r,`add`,e,n),this},delete(e){let t=F(this),{has:n,get:r}=Ct(t),i=n.call(t,e);i||=(e=F(e),n.call(t,e));let a=r?r.call(t,e):void 0,o=t.delete(e);return i&&et(t,`delete`,e,void 0,a),o},clear(){let e=F(this),t=e.size!==0,n=e.clear();return t&&et(e,`clear`,void 0,void 0,void 0),n}}),[`keys`,`values`,`entries`,Symbol.iterator].forEach(r=>{n[r]=wt(r,e,t)}),n}function Dt(e,t){let n=Et(e,t);return(r,i,a)=>i===`__v_isReactive`?!e:i===`__v_isReadonly`?e:i===`__v_isShallow`?t:i===`__v_raw`?r:Reflect.get(u(n,i)&&i in r?n:r,i,a)}var Ot={get:Dt(!1,!1)},kt={get:Dt(!1,!0)},At={get:Dt(!0,!1)},jt=new WeakMap,Mt=new WeakMap,Nt=new WeakMap,Pt=new WeakMap;function Ft(e){switch(e){case`Object`:case`Array`:return 1;case`Map`:case`Set`:case`WeakMap`:case`WeakSet`:return 2;default:return 0}}function It(e){return Vt(e)?e:zt(e,!1,yt,Ot,jt)}function Lt(e){return zt(e,!1,xt,kt,Mt)}function Rt(e){return zt(e,!0,bt,At,Nt)}function zt(e,t,n,r,i){if(!v(e)||e.__v_raw&&!(t&&e.__v_isReactive)||e.__v_skip||!Object.isExtensible(e))return e;let a=i.get(e);if(a)return a;let o=Ft(S(e));if(o===0)return e;let s=new Proxy(e,o===2?r:n);return i.set(e,s),s}function Bt(e){return Vt(e)?Bt(e.__v_raw):!!(e&&e.__v_isReactive)}function Vt(e){return!!(e&&e.__v_isReadonly)}function P(e){return!!(e&&e.__v_isShallow)}function Ht(e){return e?!!e.__v_raw:!1}function F(e){let t=e&&e.__v_raw;return t?F(t):e}function Ut(e){return!u(e,`__v_skip`)&&Object.isExtensible(e)&&oe(e,`__v_skip`,!0),e}var I=e=>v(e)?It(e):e,Wt=e=>v(e)?Rt(e):e;function L(e){return e?e.__v_isRef===!0:!1}function Gt(e){return Kt(e,!0)}function Kt(e,t){return L(e)?e:new qt(e,t)}var qt=class{constructor(e,t){this.dep=new Je,this.__v_isRef=!0,this.__v_isShallow=!1,this._rawValue=t?e:F(e),this._value=t?e:I(e),this.__v_isShallow=t}get value(){return this.dep.track(),this._value}set value(e){let t=this._rawValue,n=this.__v_isShallow||P(e)||Vt(e);e=n?e:F(e),O(e,t)&&(this._rawValue=e,this._value=n?e:I(e),this.dep.trigger())}};function Jt(e){return L(e)?e.value:e}var Yt={get:(e,t,n)=>t===`__v_raw`?e:Jt(Reflect.get(e,t,n)),set:(e,t,n,r)=>{let i=e[t];return L(i)&&!L(n)?(i.value=n,!0):Reflect.set(e,t,n,r)}};function Xt(e){return Bt(e)?e:new Proxy(e,Yt)}var Zt=class{constructor(e,t,n){this.fn=e,this.setter=t,this._value=void 0,this.dep=new Je(this),this.__v_isRef=!0,this.deps=void 0,this.depsTail=void 0,this.flags=16,this.globalVersion=Ke-1,this.next=void 0,this.effect=this,this.__v_isReadonly=!t,this.isSSR=n}notify(){if(this.flags|=16,!(this.flags&8)&&M!==this)return Me(this,!0),!0}get value(){let e=this.dep.track();return Re(this),e&&(e.version=this.dep.version),this._value}set value(e){this.setter&&this.setter(e)}};function Qt(e,t,n=!1){let r,i;return h(e)?r=e:(r=e.get,i=e.set),new Zt(r,i,n)}var $t={},en=new WeakMap,tn=void 0;function nn(e,t=!1,n=tn){if(n){let t=en.get(n);t||en.set(n,t=[]),t.push(e)}}function rn(e,n,i=t){let{immediate:a,deep:o,once:s,scheduler:l,augmentJob:u,call:f,onStop:p}=i,m=e=>o?e:P(e)||o===!1||o===0?an(e,1):an(e),g,_,v,y,b=!1,x=!1;if(L(e)?(_=()=>e.value,b=P(e)):Bt(e)?(_=()=>m(e),b=!0):d(e)?(x=!0,b=e.some(e=>Bt(e)||P(e)),_=()=>e.map(e=>{if(L(e))return e.value;if(Bt(e))return m(e);if(h(e))return f?f(e,2):e()})):_=h(e)?n?f?()=>f(e,2):e:()=>{if(v){Ue();try{v()}finally{We()}}let t=tn;tn=g;try{return f?f(e,3,[y]):e(y)}finally{tn=t}}:r,n&&o){let e=_,t=o===!0?1/0:o;_=()=>an(e(),x?t+1:t)}let S=Te(),C=()=>{g.stop(),S&&S.active&&c(S.effects,g)},w=!1;if(s&&n){let e=n;n=(...t)=>{w=!0;try{return e(...t)}finally{C()}}}let T=x?Array(e.length).fill($t):$t,ee=e=>{if(!w&&g.flags&1&&(g.dirty||e)){if(n){let t=g.run();if(e||o||b||(x?t.some((e,t)=>O(e,T[t])):O(t,T))){let e=tn;Ue();try{v&&v(),tn=g;let e=[t,T===$t?void 0:x&&T[0]===$t?[]:T,y];T=t,f?f(n,3,e):n(...e)}finally{tn=e,We()}}}else g.run()}};return u&&u(ee),g=new Oe(_),g.scheduler=l?()=>l(ee,!1):ee,y=e=>nn(e,!1,g),v=g.onStop=()=>{let e=en.get(g);if(e){if(f)f(e,4);else for(let t of e)t();en.delete(g)}},p&&(g.onStop=()=>{v(),p()}),n?a?ee(!0):T=g.run():l?l(ee.bind(null,!0),!0):g.run(),C.pause=g.pause.bind(g),C.resume=g.resume.bind(g),C.stop=C,C}function an(e,t=1/0,n){if(t<=0||!v(e)||e.__v_skip||(n||=new Map,(n.get(e)||0)>=t))return e;if(n.set(e,t),t--,L(e))an(e.value,t,n);else if(d(e)){if(Bt(e)&&!Vt(e)&&!P(e)){let r=F(e);N(r,`iterate`,$e);for(let e=0;e<r.length;e++){let i=r[e];an(L(i)?i:I(i),t,n)}}else for(let r=0;r<e.length;r++)an(e[r],t,n)}else if(p(e)||f(e))e.forEach(e=>{an(e,t,n)});else if(C(e)){for(let r in e)an(e[r],t,n);let r=F(e);for(let i of Object.getOwnPropertySymbols(r))Object.prototype.propertyIsEnumerable.call(r,i)&&an(e[i],t,n)}return e}function on(e,t,n,r){try{return r?e(...r):e()}catch(e){sn(e,t,n)}}function R(e,t,n,r){if(h(e)){let i=on(e,t,n,r);return i&&y(i)&&i.catch(e=>{sn(e,t,n,void 0,!0)}),i}if(d(e)){let i=[];for(let a=0;a<e.length;a++)i.push(R(e[a],t,n,r));return i}}function sn(e,n,r,i=!0,a=!1){let o=n?n.vnode:null,{errorHandler:s,throwUnhandledErrorInProduction:c}=n&&n.appContext.config||t;if(n){let t=n.parent,i=n.proxy,o=`https://vuejs.org/error-reference/#runtime-${r}`;for(;t;){let n=t.ec;if(n&&!t.isUnmounted&&(!a||t.scope.active)){for(let t=0;t<n.length;t++)if(n[t](e,i,o)===!1)return}t=t.parent}if(s){Ue(),on(s,null,10,[e,i,o]),We();return}}cn(e,r,o,i,c)}function cn(e,t,n,r=!0,i=!1){if(i)throw e;console.error(e)}var z=[],B=-1,ln=[],un=null,dn=0,fn=Promise.resolve(),pn=null;function mn(e){let t=pn||fn;return e?t.then(this?e.bind(this):e):t}function hn(e){let t=B+1,n=z.length;for(;t<n;){let r=t+n>>>1,i=z[r],a=Cn(i);a<e||a===e&&i.flags&2?t=r+1:n=r}return t}function gn(e){if(!(e.flags&1)){let t=Cn(e),n=z[z.length-1];!n||!(e.flags&2)&&t>=Cn(n)?z.push(e):z.splice(hn(t),0,e),e.flags|=1,_n()}}function _n(){pn||=fn.then(wn)}function vn(e){if(!d(e))un&&e.id===-1?un.splice(dn+1,0,e):e.flags&1||(ln.push(e),e.flags|=1);else for(let t=0;t<e.length;t++)ln.push(e[t]);_n()}function yn(e,t,n,r=B+1){for(;r<z.length;r++){let n=z[r];if(n&&n.flags&2){if(e&&n.id!==e.uid||t!==void 0&&!(n.id>=t))continue;z.splice(r,1),r=e?r-1:B,n.flags&4&&(n.flags&=-2),n(),n.flags&4||(n.flags&=-2)}}}function bn(e,t,n=0){if(ln.length){let e=ln,r=0;if(t){e=[];for(let i=0;i<ln.length;i++){let a=ln[i];(a.i===void 0?t.has(a):!a.i||a.i.uid<n)?ln[r++]=a:e.push(a)}}let i=[...new Set(e)].sort((e,t)=>Cn(e)-Cn(t));if(ln.length=r,un){for(let e=0;e<i.length;e++)un.push(i[e]);return}for(un=i,dn=0;dn<un.length;dn++){let e=un[dn];e.flags&4&&(e.flags&=-2),e.flags&8||e(),e.flags&=-2}un=null,dn=0}}var xn=!1;function Sn(e,t){if(xn){e();return}let n=t===void 0?void 0:new Set(ln);e(),xn=!0;try{yn(void 0,t),bn(void 0,n,t)}finally{xn=!1}}var Cn=e=>e.id==null?e.flags&2?-1:1/0:e.id;function wn(e){try{for(B=0;B<z.length;B++){let e=z[B];e&&!(e.flags&8)&&(e.flags&4&&(e.flags&=-2),on(e,e.i,e.i?15:14),e.flags&4||(e.flags&=-2))}}finally{for(;B<z.length;B++){let e=z[B];e&&(e.flags&=-2)}B=-1,z.length=0,bn(e),pn=null,(z.length||ln.length)&&wn(e)}}var V=null,Tn=null;function En(e){let t=V;return V=e,Tn=e&&e.type.__scopeId||null,t}function Dn(e,t=V,n){if(!t||e._n)return e;let r=(...n)=>{r._d&&zi(-1);let i=En(t),a=Fi.length,o;try{o=e(...n)}finally{for(let e=Fi.length;e>a;e--)Li();En(i),r._d&&zi(1)}return o};return r._n=!0,r._c=!0,r._d=!0,r}function On(e,t,n,r){let i=e;if(r===`beforeMount`)e._mount=e;else if(r===`beforeUpdate`){let n=t&&t._mount;n&&(n._latest=e,e._mount=n)}else if(r===`mounted`){let t=e._latest;e._mount=e._latest=void 0,t&&(i=t,t._mount=void 0)}let a=i.dirs,o=t&&t.dirs;for(let c=0;c<a.length;c++){let l=a[c];o?l.oldValue=o[c].value:r===`mounted`&&l.oldValue!==void 0&&(l=s({},l,{oldValue:void 0}));let u=l.dir[r];u&&(Ue(),R(u,n,8,[e.el,l,i,t]),We())}}function kn(e,t){if(Y){let n=Y.provides,r=Y.parent&&Y.parent.provides;r===n&&(n=Y.provides=Object.create(r)),n[e]=t}}function An(e,t,n=!1){let r=oa();if(r||Vr){let i=Vr?Vr._context.provides:r?r.parent==null||r.ce?r.vnode.appContext&&r.vnode.appContext.provides:r.parent.provides:void 0;if(i&&e in i)return i[e];if(arguments.length>1)return n&&h(t)?t.call(r&&r.proxy):t}}var jn=Symbol.for(`v-scx`),Mn=()=>An(jn);function Nn(e,t,n){return Pn(e,t,n)}function Pn(e,n,i=t){let{immediate:a,deep:o,flush:c,once:l}=i,u=s({},i),d=n&&a||!n&&c!==`post`,f;if(fa){if(c===`sync`){let e=Mn();f=e.__watcherHandles||=[]}else if(!d){let e=()=>{};return e.stop=r,e.resume=r,e.pause=r,e}}let p=Y,m;if(p&&Te()!==p.scope){if(p.scope.active){let e=p.scope.run(()=>new we);e.run(()=>Ee(()=>Promise.resolve().then(()=>{p=null,m&&(m.i=null)}))),u.onStop=()=>e.stop()}else p=null}u.call=(e,t,n)=>R(e,p,t,n);let h=!1;c===`post`?u.scheduler=e=>{e.i=p,U(e,p&&p.suspense)}:c!==`sync`&&(h=!0,u.scheduler=(e,t)=>{t?e():gn(e)}),u.augmentJob=e=>{m=e,n&&(e.flags|=4),h&&(e.flags|=2,p&&(e.id=p.uid,e.i=p))};let g=rn(e,n,u);return fa&&(f?f.push(g):d&&g()),g}function Fn(e,t,n){let r=this.proxy,i=g(e)?e.includes(`.`)?In(r,e):()=>r[e]:e.bind(r,r),a;h(t)?a=t:(a=t.handler,n=t);let o=la(this),s=Pn(i,a.bind(r),n);return o(),s}function In(e,t){let n=t.split(`.`);return()=>{let t=e;for(let e=0;e<n.length&&t;e++)t=t[n[e]];return t}}var Ln=Symbol(`_vte`),Rn=e=>e.__isTeleport,zn=Symbol(`_leaveCb`);function Bn(e){let t=e[0];if(e.length>1){for(let n of e)if(n.type!==Ni){t=n;break}}return t}function Vn(e){if(!Zn(e))return Rn(e.type)&&e.children?Bn(e.children):e;if(e.component)return e.component.subTree;let{shapeFlag:t,children:n}=e;if(n){if(t&16)return n[0];if(t&32&&h(n.default))return n.default()}}function Hn(e,t){if(e.shapeFlag&6&&e.component){e.transition=t;let n=e.component.subTree;Hn(Rn(n.type)&&Vn(n)||n,t)}else if(e.shapeFlag&128){let n=e.suspense;if(n){let e=n.isHydrating?n.pendingBranch:n.activeBranch;e&&Hn(e,t.clone(e))}else e.ssContent.transition=t.clone(e.ssContent),e.ssFallback.transition=t.clone(e.ssFallback)}else if(e.transition=t,e.type===W&&d(e.children)){let n=Jr(e.children,!1);n&&Hn(n,t)}}function Un(e){if(e.component)return Un(e.component.subTree);if(e.type===W){let t=d(e.children)&&Jr(e.children,!1);return t?Un(t):void 0}if(e.type!==Ni)return e}function Wn(e,t){return h(e)?s({name:e.name},t,{setup:e}):e}function Gn(e){e.ids=[e.ids[0]+e.ids[2]+++`-`,0,0]}function Kn(e,t){let n;return!!((n=Object.getOwnPropertyDescriptor(e,t))&&!n.configurable)}var qn=new WeakMap;function Jn(e,n,r,a,o=!1){if(d(e)){e.forEach((e,t)=>Jn(e,n&&(d(n)?n[t]:n),r,a,o));return}if(Xn(a)&&!o){a.shapeFlag&512&&a.type.__asyncResolved&&a.component.subTree.component&&Jn(e,n,r,a.component.subTree);return}let s=a.shapeFlag&4?ba(a.component):a.el,l=o?null:s,{i:f,r:p}=e,m=n&&n.r,_=f.refs===t?f.refs={}:f.refs,v=f.setupState,y=F(v),b=v===t?i:e=>!Kn(_,e)&&u(y,e),x=(e,t)=>!(t&&Kn(_,t));if(m!=null&&m!==p){if(Yn(n),g(m))_[m]=null,b(m)&&(v[m]=null);else if(L(m)){let e=n;x(m,e.k)&&(m.value=null),e.k&&(_[e.k]=null)}}if(h(p))on(p,f,12,[l,_]);else{let t=g(p),n=L(p);if(t||n){let i=()=>{if(e.f){let n=t?b(p)?v[p]:_[p]:x(p)||!e.k?p.value:_[e.k];if(o)d(n)&&c(n,s);else if(d(n))n.includes(s)||n.push(s);else if(t)_[p]=[s],b(p)&&(v[p]=_[p]);else{let t=[s];x(p,e.k)&&(p.value=t),e.k&&(_[e.k]=t)}}else t?(_[p]=l,b(p)&&(v[p]=l)):n&&(x(p,e.k)&&(p.value=l),e.k&&(_[e.k]=l))};if(l){let t=()=>{i(),qn.delete(e)};t.id=-1,qn.set(e,t),U(t,r)}else Yn(e),i()}}}function Yn(e){let t=qn.get(e);t&&(t.flags|=8,qn.delete(e))}le().requestIdleCallback,le().cancelIdleCallback;var Xn=e=>!!e.type.__asyncLoader,Zn=e=>e.type.__isKeepAlive;function Qn(e,t){er(e,`a`,t)}function $n(e,t){er(e,`da`,t)}function er(e,t,n=Y){let r=e.__wdc||=()=>{let t=n;for(;t;){if(t.isDeactivated)return;t=t.parent}return e()};if(nr(t,r,n),n){let e=n.parent;for(;e&&e.parent;)Zn(e.parent.vnode)&&tr(r,t,n,e),e=e.parent}}function tr(e,t,n,r){let i=nr(t,e,r,!0),a=nr(`um`,()=>c(r[t],i),n);a.flags=16}function nr(e,t,n=Y,r=!1){if(n){let i=n[e]||(n[e]=[]),a=t.__weh||=(...r)=>{Ue();let i=la(n),a=R(t,n,e,r);return i(),We(),a};return r?i.unshift(a):i.push(a),a}}var rr=e=>(t,n=Y)=>{fa&&e!==`sp`||nr(e,(...e)=>t(...e),n)},ir=rr(`bm`),ar=rr(`m`),or=rr(`bu`),sr=rr(`u`),cr=rr(`bum`),lr=rr(`um`),ur=rr(`sp`),dr=rr(`rtg`),fr=rr(`rtc`);function pr(e,t=Y){nr(`ec`,e,t)}var mr=`components`;function hr(e,t){return _r(mr,e,!0,t)||e}var gr=Symbol.for(`v-ndc`);function _r(e,t,n=!0,r=!1){let i=V||Y;if(i){let n=i.type;if(e===mr){let e=xa(n,!1);if(e&&(e===t||e===E(t)||e===ie(E(t))))return n}let a=vr(i[e]||n[e],t)||vr(i.appContext[e],t);return!a&&r?n:a}}function vr(e,t){return e&&(e[t]||e[E(t)]||e[ie(E(t))])}var yr=e=>e?da(e)?ba(e):yr(e.parent):null,br=s(Object.create(null),{$:e=>e,$el:e=>e.vnode.el,$data:e=>e.data,$props:e=>e.props,$attrs:e=>e.attrs,$slots:e=>e.slots,$refs:e=>e.refs,$parent:e=>yr(e.parent),$root:e=>yr(e.root),$host:e=>e.ce,$emit:e=>e.emit,$options:e=>kr(e),$forceUpdate:e=>e.f||=()=>{gn(e.update)},$nextTick:e=>e.n||=mn.bind(e.proxy),$watch:e=>Fn.bind(e)}),xr=(e,n)=>e!==t&&!e.__isScriptSetup&&u(e,n),Sr={get({_:e},n){if(n===`__v_skip`)return!0;let{ctx:r,setupState:i,data:a,props:o,accessCache:s,type:c,appContext:l}=e;if(n[0]!==`$`){let e=s[n];if(e!==void 0)switch(e){case 1:return i[n];case 2:return a[n];case 4:return r[n];case 3:return o[n]}else if(xr(i,n))return s[n]=1,i[n];else if(a!==t&&u(a,n))return s[n]=2,a[n];else if(u(o,n))return s[n]=3,o[n];else if(r!==t&&u(r,n))return s[n]=4,r[n];else wr&&(s[n]=0)}let d=br[n],f,p;if(d)return n===`$attrs`&&N(e.attrs,`get`,``),d(e);if((f=c.__cssModules)&&(f=f[n]))return f;if(r!==t&&u(r,n))return s[n]=4,r[n];if(p=l.config.globalProperties,u(p,n))return p[n]},set({_:e},n,r){let{data:i,setupState:a,ctx:o}=e;return xr(a,n)?(a[n]=r,!0):i!==t&&u(i,n)?(i[n]=r,!0):u(e.props,n)||n[0]===`$`&&n.slice(1)in e?!1:(o[n]=r,!0)},has({_:{data:e,setupState:n,accessCache:r,ctx:i,appContext:a,props:o,type:s}},c){let l;return!!(r[c]||e!==t&&c[0]!==`$`&&u(e,c)||xr(n,c)||u(o,c)||u(i,c)||u(br,c)||u(a.config.globalProperties,c)||(l=s.__cssModules)&&l[c])},defineProperty(e,t,n){return n.get==null?u(n,`value`)&&this.set(e,t,n.value,null):e._.accessCache[t]=0,Reflect.defineProperty(e,t,n)}};function Cr(e){return d(e)?e.reduce((e,t)=>(e[t]=null,e),{}):e}var wr=!0;function Tr(e){let t=kr(e),n=e.proxy,i=e.ctx;wr=!1,t.beforeCreate&&Dr(t.beforeCreate,e,`bc`);let{data:a,computed:o,methods:s,watch:c,provide:l,inject:u,created:f,beforeMount:p,mounted:m,beforeUpdate:g,updated:_,activated:y,deactivated:b,beforeDestroy:x,beforeUnmount:S,destroyed:C,unmounted:w,render:T,renderTracked:ee,renderTriggered:te,errorCaptured:ne,serverPrefetch:E,expose:re,inheritAttrs:D,components:ie,directives:ae,filters:O}=t;if(u&&Er(u,i,null),s)for(let e in s){let t=s[e];h(t)&&(i[e]=t.bind(n))}if(a){let t=a.call(n,n);v(t)&&(e.data=It(t))}if(wr=!0,o)for(let e in o){let t=o[e],a=X({get:h(t)?t.bind(n,n):h(t.get)?t.get.bind(n,n):r,set:!h(t)&&h(t.set)?t.set.bind(n):r});Object.defineProperty(i,e,{enumerable:!0,configurable:!0,get:()=>a.value,set:e=>a.value=e})}if(c)for(let e in c)Or(c[e],i,n,e);if(l){let e=h(l)?l.call(n):l;Reflect.ownKeys(e).forEach(t=>{kn(t,e[t])})}f&&Dr(f,e,`c`);function k(e,t){d(t)?t.forEach(t=>e(t.bind(n))):t&&e(t.bind(n))}if(k(ir,p),k(ar,m),k(or,g),k(sr,_),k(Qn,y),k($n,b),k(pr,ne),k(fr,ee),k(dr,te),k(cr,S),k(lr,w),k(ur,E),d(re)){if(re.length){let t=e.exposed||={};re.forEach(e=>{Object.defineProperty(t,e,{get:()=>n[e],set:t=>n[e]=t,enumerable:!0})})}else e.exposed||={}}T&&e.render===r&&(e.render=T),D!=null&&(e.inheritAttrs=D),ie&&(e.components=ie),ae&&(e.directives=ae),E&&Gn(e)}function Er(e,t,n=r){d(e)&&(e=Pr(e));for(let n in e){let r=e[n],i;i=v(r)?`default`in r?An(r.from||n,r.default,!0):An(r.from||n):An(r),L(i)?Object.defineProperty(t,n,{enumerable:!0,configurable:!0,get:()=>i.value,set:e=>i.value=e}):t[n]=i}}function Dr(e,t,n){R(d(e)?e.map(e=>e.bind(t.proxy)):e.bind(t.proxy),t,n)}function Or(e,t,n,r){let i=r.includes(`.`)?In(n,r):()=>n[r];if(g(e)){let n=t[e];h(n)&&Nn(i,n)}else if(h(e))Nn(i,e.bind(n));else if(v(e)){if(d(e))e.forEach(e=>Or(e,t,n,r));else{let r=h(e.handler)?e.handler.bind(n):t[e.handler];h(r)&&Nn(i,r,e)}}}function kr(e){let t=e.type,{mixins:n,extends:r}=t,{mixins:i,optionsCache:a,config:{optionMergeStrategies:o}}=e.appContext,s=a.get(t),c;return s?c=s:!i.length&&!n&&!r?c=t:(c={},i.length&&i.forEach(e=>Ar(c,e,o,!0)),Ar(c,t,o)),v(t)&&a.set(t,c),c}function Ar(e,t,n,r=!1){let{mixins:i,extends:a}=t;a&&Ar(e,a,n,!0),i&&i.forEach(t=>Ar(e,t,n,!0));for(let i in t)if(!(r&&i===`expose`)){let r=jr[i]||n&&n[i];e[i]=r?r(e[i],t[i]):t[i]}return e}var jr={data:Mr,props:Ir,emits:Ir,methods:Fr,computed:Fr,beforeCreate:H,created:H,beforeMount:H,mounted:H,beforeUpdate:H,updated:H,beforeDestroy:H,beforeUnmount:H,destroyed:H,unmounted:H,activated:H,deactivated:H,errorCaptured:H,serverPrefetch:H,components:Fr,directives:Fr,watch:Lr,provide:Mr,inject:Nr};function Mr(e,t){return t?e?function(){return s(h(e)?e.call(this,this):e,h(t)?t.call(this,this):t)}:t:e}function Nr(e,t){return Fr(Pr(e),Pr(t))}function Pr(e){if(d(e)){let t={};for(let n=0;n<e.length;n++)t[e[n]]=e[n];return t}return e}function H(e,t){return e?[...new Set([].concat(e,t))]:t}function Fr(e,t){return e?s(Object.create(null),e,t):t}function Ir(e,t){return e?d(e)&&d(t)?[...new Set([...e,...t])]:s(Object.create(null),Cr(e),Cr(t??{})):t}function Lr(e,t){if(!e)return t;if(!t)return e;let n=s(Object.create(null),e);for(let r in t)n[r]=H(e[r],t[r]);return n}function Rr(){return{app:null,config:{isNativeTag:i,performance:!1,globalProperties:{},optionMergeStrategies:{},errorHandler:void 0,warnHandler:void 0,compilerOptions:{}},mixins:[],components:{},directives:{},provides:Object.create(null),optionsCache:new WeakMap,propsCache:new WeakMap,emitsCache:new WeakMap}}var zr=0;function Br(e,t){return function(n,r=null){h(n)||(n=s({},n)),r!=null&&!v(r)&&(r=null);let i=Rr(),a=new WeakSet,o=[],c=!1,l=i.app={_uid:zr++,_component:n,_props:r,_container:null,_context:i,_instance:null,version:wa,get config(){return i.config},set config(e){},use(e,...t){return a.has(e)||(e&&h(e.install)?(a.add(e),e.install(l,...t)):h(e)&&(a.add(e),e(l,...t))),l},mixin(e){return i.mixins.includes(e)||i.mixins.push(e),l},component(e,t){return t?(i.components[e]=t,l):i.components[e]},directive(e,t){return t?(i.directives[e]=t,l):i.directives[e]},mount(a,o,s){if(!c){let u=l._ceVNode||q(n,r);return u.appContext=i,s===!0?s=`svg`:s===!1&&(s=void 0),o&&t?t(u,a):e(u,a,s),c=!0,l._container=a,a.__vue_app__=l,ba(u.component)}},onUnmount(e){o.push(e)},unmount(){c&&(R(o,l._instance,16),e(null,l._container),delete l._container.__vue_app__)},provide(e,t){return i.provides[e]=t,l},runWithContext(e){let t=Vr;Vr=l;try{return e()}finally{Vr=t}}};return l}}var Vr=null,Hr=(e,t)=>t===`modelValue`||t===`model-value`?e.modelModifiers:e[`${t}Modifiers`]||e[`${E(t)}Modifiers`]||e[`${D(t)}Modifiers`];function Ur(e,n,...r){if(e.isUnmounted)return;let i=e.vnode.props||t,a=r,o=n.startsWith(`update:`),s=o&&Hr(i,n.slice(7));s&&(s.trim&&(a=r.map(e=>g(e)?e.trim():e)),s.number&&(a=a.map(se)));let c,l=i[c=ae(n)]||i[c=ae(E(n))];!l&&o&&(l=i[c=ae(D(n))]),l&&R(l,e,6,a);let u=i[c+`Once`];if(u){if(!e.emitted)e.emitted={};else if(e.emitted[c])return;e.emitted[c]=!0,R(u,e,6,a)}}var Wr=new WeakMap;function Gr(e,t,n=!1){let r=n?Wr:t.emitsCache,i=r.get(e);if(i!==void 0)return i;let a=e.emits,o={},c=!1;if(!h(e)){let r=e=>{let n=Gr(e,t,!0);n&&(c=!0,s(o,n))};!n&&t.mixins.length&&t.mixins.forEach(r),e.extends&&r(e.extends),e.mixins&&e.mixins.forEach(r)}return!a&&!c?(v(e)&&r.set(e,null),null):(d(a)?a.forEach(e=>o[e]=null):s(o,a),v(e)&&r.set(e,o),o)}function Kr(e,t){return!e||!a(t)?!1:(t=t.slice(2),t=t===`Once`?t:t.replace(/Once$/,``),u(e,t[0].toLowerCase()+t.slice(1))||u(e,D(t))||u(e,t))}function qr(e){let{type:t,vnode:n,proxy:r,withProxy:i,propsOptions:[a],slots:s,attrs:c,emit:l,render:u,renderCache:d,props:f,data:p,setupState:m,ctx:h,inheritAttrs:g}=e,_=En(e),v,y;try{if(n.shapeFlag&4){let e=i||r,t=e;v=Zi(u.call(t,e,d,f,m,p,h)),y=c}else{let e=t;v=Zi(e.length>1?e(f,{attrs:c,slots:s,emit:l}):e(f,null)),y=t.props?c:Yr(c)}}catch(t){Fi.length=0,sn(t,e,1),v=q(Ni)}let b=v;if(y&&g!==!1){let e=Object.keys(y),{shapeFlag:t}=b;e.length&&t&7&&(a&&e.some(o)&&(y=Xr(y,a)),b=Yi(b,y,!1,!0))}return n.dirs&&(b=Yi(b,null,!1,!0),b.dirs=b.dirs?b.dirs.concat(n.dirs):n.dirs),n.transition&&Hn(Rn(b.type)&&Vn(b)||b,n.transition),v=b,En(_),v}function Jr(e,t=!0){let n;for(let t=0;t<e.length;t++){let r=e[t];if(Ui(r)){if(r.type!==Ni||r.children===`v-if`){if(n)return;n=r}}else return}return n}var Yr=e=>{let t;for(let n in e)(n===`class`||n===`style`||a(n))&&((t||={})[n]=e[n]);return t},Xr=(e,t)=>{let n={};for(let r in e)o(r)&&r.slice(9)in t||(n[r]=e[r]);return n};function Zr(e,t,n){let{props:r,children:i,component:a}=e,{props:o,children:s,patchFlag:c}=t,l=a.emitsOptions;if(t.dirs||t.transition)return!0;if(n&&c>=0){if(c&1024)return!0;if(c&16)return r?Qr(r,o,l):!!o;if(c&8){let e=t.dynamicProps;for(let t=0;t<e.length;t++){let n=e[t];if($r(o,r,n)&&!Kr(l,n))return!0}}}else return(i||s)&&(!s||!s.$stable)?!0:r===o?!1:r?!o||Qr(r,o,l):!!o;return!1}function Qr(e,t,n){let r=Object.keys(t);if(r.length!==Object.keys(e).length)return!0;for(let i=0;i<r.length;i++){let a=r[i];if(!u(e,a)||$r(t,e,a)&&!Kr(n,a))return!0}return!1}function $r(e,t,n){let r=e[n],i=t[n];return n===`style`&&v(r)&&v(i)?!Se(r,i):r!==i}function ei({vnode:e,parent:t,suspense:n},r){for(;t;){let n=t.subTree;if(n.suspense&&n.suspense.activeBranch===e&&(n.suspense.vnode.el=n.el=r,e=n),n===e)(e=t.vnode).el=r,t=t.parent;else break}n&&n.activeBranch===e&&(n.vnode.el=r)}var ti={},ni=()=>Object.create(ti),ri=e=>Object.getPrototypeOf(e)===ti;function ii(e,t,n,r=!1){let i={},a=ni();e.propsDefaults=Object.create(null),oi(e,t,i,a);for(let t in e.propsOptions[0])t in i||(i[t]=void 0);e.props=n?r?i:Lt(i):e.type.props?i:a,e.attrs=a}function ai(e,t,n,r){let{props:i,attrs:a,vnode:{patchFlag:o}}=e,s=F(i),[c]=e.propsOptions,l=!1;if((r||o>0)&&!(o&16)){if(o&8){let n=e.vnode.dynamicProps;for(let r=0;r<n.length;r++){let o=n[r];if(Kr(e.emitsOptions,o))continue;let d=t[o];if(c){if(u(a,o))d!==a[o]&&(a[o]=d,l=!0);else{let t=E(o);i[t]=si(c,s,t,d,e,!1)}}else d!==a[o]&&(a[o]=d,l=!0)}}}else{oi(e,t,i,a)&&(l=!0);let r;for(let a in s)t&&(u(t,a)||(r=D(a))!==a&&u(t,r))||(c?n&&(n[a]!==void 0||n[r]!==void 0)&&(i[a]=si(c,s,a,void 0,e,!0)):delete i[a]);if(a!==s)for(let e in a)t&&u(t,e)||(delete a[e],l=!0)}l&&et(e.attrs,`set`,``)}function oi(e,n,r,i){let[a,o]=e.propsOptions,s=!1,c;if(n)for(let t in n){if(T(t))continue;let l=n[t],d;a&&u(a,d=E(t))?!o||!o.includes(d)?r[d]=l:(c||={})[d]=l:Kr(e.emitsOptions,t)||t in i&&l===i[t]||(i[t]=l,s=!0)}if(o){let n=F(r),i=c||t;for(let t=0;t<o.length;t++){let s=o[t];r[s]=si(a,n,s,i[s],e,!u(i,s))}}return s}function si(e,t,n,r,i,a){let o=e[n];if(o!=null){let e=u(o,`default`);if(e&&r===void 0){let e=o.default;if(o.type!==Function&&!o.skipFactory&&h(e)){let{propsDefaults:a}=i;if(n in a)r=a[n];else{let o=la(i);r=a[n]=e.call(null,t),o()}}else r=e;i.ce&&i.ce._setProp(n,r)}o[0]&&(a&&!e?r=!1:o[1]&&(r===``||r===D(n))&&(r=!0))}return r}var ci=new WeakMap;function li(e,r,i=!1){let a=i?ci:r.propsCache,o=a.get(e);if(o)return o;let c=e.props,l={},f=[],p=!1;if(!h(e)){let t=e=>{p=!0;let[t,n]=li(e,r,!0);s(l,t),n&&f.push(...n)};!i&&r.mixins.length&&r.mixins.forEach(t),e.extends&&t(e.extends),e.mixins&&e.mixins.forEach(t)}if(!c&&!p)return v(e)&&a.set(e,n),n;if(d(c))for(let e=0;e<c.length;e++){let n=E(c[e]);ui(n)&&(l[n]=t)}else if(c)for(let e in c){let t=E(e);if(ui(t)){let n=c[e],r=l[t]=d(n)||h(n)?{type:n}:s({},n),i=r.type,a=!1,o=!0;if(d(i))for(let e=0;e<i.length;++e){let t=i[e],n=h(t)&&t.name;if(n===`Boolean`){a=!0;break}n===`String`&&(o=!1)}else a=h(i)&&i.name===`Boolean`;r[0]=a,r[1]=o,(a||u(r,`default`))&&f.push(t)}}let m=[l,f];return v(e)&&a.set(e,m),m}function ui(e){return e[0]!==`$`&&!T(e)}var di=e=>e===`_`||e===`_ctx`||e===`$stable`,fi=e=>d(e)?e.map(Zi):[Zi(e)],pi=(e,t,n)=>{if(t._n)return t;let r=Dn((...e)=>fi(t(...e)),n);return r._c=!1,r},mi=(e,t,n)=>{let r=e._ctx;for(let n in e){if(di(n))continue;let i=e[n];if(h(i))t[n]=pi(n,i,r);else if(i!=null){let e=fi(i);t[n]=()=>e}}},hi=(e,t)=>{let n=fi(t);e.slots.default=()=>n},gi=(e,t,n)=>{for(let r in t)(n||!di(r))&&(e[r]=t[r])},_i=(e,t,n)=>{let r=e.slots=ni();if(e.vnode.shapeFlag&32){let e=t._;e?(gi(r,t,n),n&&oe(r,`_`,e,!0)):mi(t,r)}else t&&hi(e,t)},vi=(e,n,r)=>{let{vnode:i,slots:a}=e,o=!0,s=t;if(i.shapeFlag&32){let e=n._;e?r&&e===1?o=!1:gi(a,n,r):(o=!n.$stable,mi(n,a)),s=n}else n&&(hi(e,n),s={default:1});if(o)for(let e in a)!di(e)&&s[e]==null&&delete a[e]},U=ji;function yi(e){return bi(e)}function bi(e,i){let a=le();a.__VUE__=!0;let{insert:o,remove:s,patchProp:c,createElement:l,createText:u,createComment:d,setText:f,setElementText:p,parentNode:m,nextSibling:h,setScopeId:g=r,insertStaticContent:_}=e,v=(e,t,r,i=null,a=null,o=null,s=void 0,c=null,l=!!t.dynamicChildren)=>{if(e===t)return;e&&!Wi(e,t)&&(i=ve(e),A(e,a,o,!0),e=null),t.patchFlag===-2&&(l=!1,t.dynamicChildren=null),t.dynamicChildren&&e&&e.dynamicChildren&&e.dynamicChildren.hasOnce&&(t.dynamicChildren===n&&(t.dynamicChildren=[]),t.dynamicChildren.hasOnce=!0);let{type:u,ref:d,shapeFlag:f}=t;switch(u){case Mi:y(e,t,r,i);break;case Ni:b(e,t,r,i);break;case Pi:e??x(t,r,i,s);break;case W:ie(e,t,r,i,a,o,s,c,l);break;default:f&1?w(e,t,r,i,a,o,s,c,l):f&6?ae(e,t,r,i,a,o,s,c,l):(f&64||f&128)&&u.process(e,t,r,i,a,o,s,c,l,be)}d!=null&&a?Jn(d,e&&e.ref,o,t||e,!t):d==null&&e&&e.ref!=null&&Jn(e.ref,null,o,e,!0)},y=(e,t,n,r)=>{if(e==null)o(t.el=u(t.children),n,r);else{let n=t.el=e.el;t.children!==e.children&&f(n,t.children)}},b=(e,t,n,r)=>{e==null?o(t.el=d(t.children||``),n,r):t.el=e.el},x=(e,t,n,r)=>{[e.el,e.anchor]=_(e.children,t,n,r,e.el,e.anchor)},S=({el:e,anchor:t},n,r)=>{let i;for(;e&&e!==t;)i=h(e),o(e,n,r),e=i;o(t,n,r)},C=({el:e,anchor:t})=>{let n;for(;e&&e!==t;)n=h(e),s(e),e=n;s(t)},w=(e,t,n,r,i,a,o,s,c)=>{if(t.type===`svg`?o=`svg`:t.type===`math`&&(o=`mathml`),e==null)ee(t,n,r,i,a,o,s,c);else{let n=e.el&&e.el._isVueCE?e.el:null;try{n&&n._beginPatch(),E(e,t,i,a,o,s,c)}finally{n&&n._endPatch()}}},ee=(e,t,n,r,i,a,s,u)=>{let d,f,{props:m,shapeFlag:h,transition:g,dirs:_}=e;if(d=e.el=l(e.type,a,m&&m.is,m),h&8?p(d,e.children):h&16&&ne(e.children,d,null,r,i,xi(e,a),s,u),_&&On(e,null,r,`created`),te(d,e,e.scopeId,s,r),m){for(let e in m)e!==`value`&&!T(e)&&c(d,e,null,m[e],a,r);`value`in m&&c(d,`value`,null,m.value,a),(f=m.onVnodeBeforeMount)&&ta(f,r,e)}_&&On(e,null,r,`beforeMount`);let v=Ci(i,g);v?g.beforeEnter(d):g&&!g.persisted&&(d[Ai]=!0),o(d,t,n),((f=m&&m.onVnodeMounted)||v||_)&&U(()=>{try{f&&ta(f,r,e),v&&g.enter(d),_&&On(e,null,r,`mounted`)}finally{}},i)},te=(e,t,n,r,i)=>{if(n&&g(e,n),r)for(let t=0;t<r.length;t++)g(e,r[t]);if(i){let n=i.subTree;if(t===n||ki(n.type)&&(n.ssContent===t||n.ssFallback===t)){let t=i.vnode;te(e,t,t.scopeId,t.slotScopeIds,i.parent)}}},ne=(e,t,n,r,i,a,o,s,c=0)=>{for(let l=c;l<e.length;l++){let c=e[l]=s?Qi(e[l]):Zi(e[l]);v(null,c,t,n,r,i,a,o,s)}},E=(e,n,r,i,a,o,s)=>{let l=n.el=e.el,{patchFlag:u,dynamicChildren:d,dirs:f}=n;u|=e.patchFlag&16;let m=e.props||t,h=n.props||t,g;if(r&&Si(r,!1),(g=h.onVnodeBeforeUpdate)&&ta(g,r,n,e),f&&On(n,e,r,`beforeUpdate`),r&&Si(r,!0),d&&(!e.dynamicChildren||e.dynamicChildren.length!==d.length)&&(u=0,s=!1,d=null),(m.innerHTML&&h.innerHTML==null||m.textContent&&h.textContent==null)&&p(l,``),d?re(e.dynamicChildren,d,l,r,i,xi(n,a),o):s||ue(e,n,l,null,r,i,xi(n,a),o,!1),u>0){if(u&16)D(l,m,h,r,a);else if(u&2&&m.class!==h.class&&c(l,`class`,null,h.class,a),u&4&&c(l,`style`,m.style,h.style,a),u&8){let e=n.dynamicProps;for(let t=0;t<e.length;t++){let n=e[t],i=m[n],o=h[n];(o!==i||n===`value`)&&c(l,n,i,o,a,r)}}u&1&&e.children!==n.children&&p(l,n.children)}else!s&&d==null&&D(l,m,h,r,a);((g=h.onVnodeUpdated)||f)&&U(()=>{g&&ta(g,r,n,e),f&&On(n,e,r,`updated`)},i)},re=(e,t,n,r,i,a,o)=>{for(let s=0;s<t.length;s++){let c=e[s],l=t[s],u=c.el||Oi(c),d=u&&(c.type===W||!Wi(c,l)||c.shapeFlag&198)?m(u):n;v(c,l,d,null,r,i,a,o,!0)}},D=(e,n,r,i,a)=>{if(n!==r){if(n!==t)for(let t in n)!T(t)&&!(t in r)&&c(e,t,n[t],null,a,i);for(let t in r){if(T(t))continue;let o=r[t],s=n[t];o!==s&&t!==`value`&&c(e,t,s,o,a,i)}`value`in r&&c(e,`value`,n.value,r.value,a)}},ie=(e,t,n,r,i,a,s,c,l)=>{let d=t.el=e?e.el:u(``),f=t.anchor=e?e.anchor:u(``),{patchFlag:p,dynamicChildren:m,slotScopeIds:h}=t;h&&(c=c?c.concat(h):h),e==null?(o(d,n,r),o(f,n,r),ne(t.children||[],n,f,i,a,s,c,l)):p>0&&p&64&&m&&e.dynamicChildren&&e.dynamicChildren.length===m.length?(re(e.dynamicChildren,m,n,i,a,s,c),(t.key!=null||i&&t===i.subTree)&&wi(e,t,!0)):ue(e,t,n,f,i,a,s,c,l)},ae=(e,t,n,r,i,a,o,s,c)=>{t.slotScopeIds=s,e==null?t.shapeFlag&512?i.ctx.activate(t,n,r,o,c):O(t,n,r,i,a,o,c):oe(e,t,c)},O=(e,t,n,r,i,a,o)=>{let s=e.component=aa(e,r,i);if(Zn(e)&&(s.ctx.renderer=be),pa(s,!1,o),s.asyncDep){if(i&&i.registerDep(s,se,o,a),!e.el){let r=s.subTree=q(Ni);b(null,r,t,n),e.placeholder=r.el}}else se(s,e,t,n,i,a,o)},oe=(e,t,n)=>{let r=t.component=e.component;if(Zr(e,t,n)){if(r.asyncDep&&!r.asyncResolved){t.el=e.el,t.placeholder=e.placeholder,ce(r,t,n);return}r.next=t,r.update()}else t.el=e.el,t.placeholder=e.placeholder,r.vnode=t},se=(e,t,n,r,i,a,o)=>{let s=()=>{if(e.isMounted){let{next:t,bu:n,u:r,parent:s,vnode:c}=e;{let n=Ei(e);if(n){t&&(t.el=c.el,ce(e,t,o)),n.asyncDep.then(()=>{let t=()=>{e.job.flags&8||(i&&i.pendingBranch?U(t,i):l())};t.flags=48,U(t,i)});return}}let u=t,d;Si(e,!1),t?(t.el=c.el,ce(e,t,o)):t=c,n&&k(n),(d=t.props&&t.props.onVnodeBeforeUpdate)&&ta(d,s,t,c),Si(e,!0);let f=qr(e),p=e.subTree;e.subTree=f,v(p,f,m(p.el||Oi(p)),ve(p),e,i,a),t.el=f.el,u===null&&ei(e,f.el),r&&U(r,i),(d=t.props&&t.props.onVnodeUpdated)&&U(()=>ta(d,s,t,c),i)}else{let o,{el:s,props:c}=t,{bm:l,m:u,parent:d,root:f,type:p}=e,m=Xn(t);if(Si(e,!1),l&&k(l),!m&&(o=c&&c.onVnodeBeforeMount)&&ta(o,d,t),Si(e,!0),s&&Se){let t=()=>{e.subTree=qr(e),Se(s,e.subTree,e,i,null)};m&&p.__asyncHydrate?p.__asyncHydrate(s,e,t):t()}else{f.ce&&f.ce._hasShadowRoot()&&f.ce._injectChildStyle(p,e.parent?e.parent.type:void 0);let o=e.subTree=qr(e);v(null,o,n,r,e,i,a),t.el=o.el}if(u&&U(u,i),!m&&(o=c&&c.onVnodeMounted)){let e=t;U(()=>ta(o,d,e),i)}(t.shapeFlag&256||d&&Xn(d.vnode)&&d.vnode.shapeFlag&256)&&e.a&&U(e.a,i),e.isMounted=!0,t=n=r=null}};e.scope.on();let c=e.effect=new Oe(s);e.scope.off();let l=e.update=c.run.bind(c),u=e.job=c.runIfDirty.bind(c);u.i=e,u.id=e.uid,c.scheduler=()=>gn(u),Si(e,!0),l()},ce=(e,t,n)=>{t.component=e;let r=e.vnode.props;e.vnode=t,e.next=null,ai(e,t.props,r,n),vi(e,t.children,n),Ue(),yn(e),We()},ue=(e,t,n,r,i,a,o,s,c=!1)=>{let l=e&&e.children,u=e?e.shapeFlag:0,d=t.children,{patchFlag:f,shapeFlag:m}=t;if(f>0){if(f&128){fe(l,d,n,r,i,a,o,s,c);return}if(f&256){de(l,d,n,r,i,a,o,s,c);return}}m&8?(u&16&&_e(l,i,a),d!==l&&p(n,d)):u&16?m&16?fe(l,d,n,r,i,a,o,s,c):_e(l,i,a,!0):(u&8&&p(n,``),m&16&&ne(d,n,r,i,a,o,s,c))},de=(e,t,r,i,a,o,s,c,l)=>{e||=n,t||=n;let u=e.length,d=t.length,f=Math.min(u,d),p=0;for(;p<f;p++){let n=t[p]=l?Qi(t[p]):Zi(t[p]);v(e[p],n,r,null,a,o,s,c,l)}u>d?_e(e,a,o,!0,!1,f):ne(t,r,i,a,o,s,c,l,f)},fe=(e,t,r,i,a,o,s,c,l)=>{let u=0,d=t.length,f=e.length-1,p=d-1;for(;u<=f&&u<=p;){let n=e[u],i=t[u]=l?Qi(t[u]):Zi(t[u]);if(Wi(n,i))v(n,i,r,null,a,o,s,c,l);else break;u++}for(;u<=f&&u<=p;){let n=e[f],i=t[p]=l?Qi(t[p]):Zi(t[p]);if(Wi(n,i))v(n,i,r,null,a,o,s,c,l);else break;f--,p--}if(u>f){if(u<=p){let e=p+1,n=e<d?t[e].el:i;for(;u<=p;)v(null,t[u]=l?Qi(t[u]):Zi(t[u]),r,n,a,o,s,c,l),u++}}else if(u>p)for(;u<=f;)A(e[u],a,o,!0),u++;else{let m=u,h=u,g=new Map;for(u=h;u<=p;u++){let e=t[u]=l?Qi(t[u]):Zi(t[u]);e.key!=null&&g.set(e.key,u)}let _,y=0,b=p-h+1,x=!1,S=0,C=Array(b);for(u=0;u<b;u++)C[u]=0;for(u=m;u<=f;u++){let n=e[u];if(y>=b){A(n,a,o,!0);continue}let i;if(n.key!=null)i=g.get(n.key);else for(_=h;_<=p;_++)if(C[_-h]===0&&Wi(n,t[_])){i=_;break}i===void 0?A(n,a,o,!0):(C[i-h]=u+1,i>=S?S=i:x=!0,v(n,t[i],r,null,a,o,s,c,l),y++)}let w=x?Ti(C):n;for(_=w.length-1,u=b-1;u>=0;u--){let e=h+u,n=t[e],f=t[e+1],p=e+1<d?f.el||Oi(f):i;C[u]===0?v(null,n,r,p,a,o,s,c,l):x&&(_<0||u!==w[_]?pe(n,r,p,2):_--)}}},pe=(e,t,n,r,i=null)=>{let{el:a,type:c,transition:l,children:u,shapeFlag:d}=e;if(d&6)pe(e.component.subTree,t,n,r);else if(d&128)e.suspense.move(t,n,r);else if(d&64)c.move(e,t,n,be);else if(c===W){o(a,t,n);for(let e=0;e<u.length;e++)pe(u[e],t,n,r);o(e.anchor,t,n)}else if(c===Pi)S(e,t,n);else if(r!==2&&d&1&&l){if(r===0)l.persisted&&!a[zn]?o(a,t,n):(l.beforeEnter(a),o(a,t,n),U(()=>l.enter(a),i));else{let{leave:r,delayLeave:i,afterLeave:c}=l,u=()=>{e.ctx.isUnmounted?s(a):o(a,t,n)},d=()=>{let e=a._isLeaving||!!a[zn];a._isLeaving&&a[zn](!0),l.persisted&&!e?u():r(a,()=>{u(),c&&c()})};i?i(a,u,d):d()}}else o(a,t,n)},A=(e,t,n,r=!1,i=!1)=>{let{type:a,props:o,ref:s,children:c,dynamicChildren:l,shapeFlag:u,patchFlag:d,dirs:f,cacheIndex:p,memo:m}=e;if((d===-2||l&&l.hasOnce)&&(i=!1),s!=null&&(Ue(),Jn(s,null,n,e,!0),We()),p==null||e.ctx&&e.ctx!==t||(t.renderCache[p]=void 0),u&256&&t.ctx.deactivate(e))return;let h=u&1&&f,g=!Xn(e),_;if(g&&(_=o&&o.onVnodeBeforeUnmount)&&ta(_,t,e),u&6)ge(e.component,n,r);else{if(u&128){e.suspense.unmount(n,r);return}h&&On(e,null,t,`beforeUnmount`),u&64?e.type.remove(e,t,n,be,r):l&&!l.hasOnce&&(a!==W||d>0&&d&64)?_e(l,t,n,!1,!0):(a===W&&d&384||!i&&u&16)&&_e(c,t,n),r&&me(e)}let v=m!=null&&p==null;(g&&(_=o&&o.onVnodeUnmounted)||h||v)&&U(()=>{_&&ta(_,t,e),h&&On(e,null,t,`unmounted`),v&&(e.el=null)},n)},me=e=>{let{type:t,el:n,anchor:r,transition:i}=e,a=t===W;if(a&&!i){he(n,r);return}if(t===Pi){C(e),i&&!i.persisted&&i.afterLeave&&i.afterLeave();return}let o=a?Un(e):e,c=()=>{a?m(n)&&he(n,r):s(n),i&&!i.persisted&&i.afterLeave&&i.afterLeave()};if(o&&o.shapeFlag&1&&i&&!i.persisted){let{leave:e,delayLeave:t}=i,n=o.el,r=()=>e(n,c);t?t(n,c,r):r()}else c()},he=(e,t)=>{let n;for(;e!==t;)n=h(e),s(e),e=n;s(t)},ge=(e,t,n)=>{let{bum:r,scope:i,job:a,subTree:o,um:s,m:c,a:l}=e;Di(c),Di(l),r&&k(r),i.stop(),a?(a.flags|=8,A(o,e,t,n)):o&&(o.transition=e.vnode.transition,A(o,e,t,n)),s&&U(s,t);let u=()=>{e.isUnmounted=!0};u.flags=16,U(u,t)},_e=(e,t,n,r=!1,i=!1,a=0)=>{for(let o=a;o<e.length;o++)A(e[o],t,n,r,i)},ve=e=>{if(e.shapeFlag&6)return ve(e.component.subTree);if(e.shapeFlag&128)return e.suspense.next();let t=h(e.anchor||e.el),n=t&&t[Ln];return n?h(n):t},ye=(e,t,n)=>{Sn(()=>{e==null?t._vnode&&A(t._vnode,null,null,!0):v(t._vnode||null,e,t,null,null,null,n),t._vnode=e},e&&t._vnode?void 0:e&&e.component?e.component.uid:ia())},be={p:v,um:A,m:pe,r:me,mt:O,mc:ne,pc:ue,pbc:re,n:ve,o:e},xe,Se;return i&&([xe,Se]=i(be)),{render:ye,hydrate:xe,createApp:Br(ye,xe)}}function xi({type:e,props:t},n){return n===`svg`&&e===`foreignObject`||n===`mathml`&&e===`annotation-xml`&&t&&t.encoding&&t.encoding.includes(`html`)?void 0:n}function Si({effect:e,job:t},n){n?(e.flags|=32,t.flags|=4):(e.flags&=-33,t.flags&=-5)}function Ci(e,t){return(!e||e&&!e.pendingBranch)&&t&&!t.persisted}function wi(e,t,n=!1){let r=e.children,i=t.children;if(d(r)&&d(i))for(let e=0;e<r.length;e++){let t=r[e],a=i[e];a.shapeFlag&1&&!a.dynamicChildren&&((a.patchFlag<=0||a.patchFlag===32)&&(a=i[e]=Qi(i[e]),a.el=t.el),!n&&a.patchFlag!==-2&&wi(t,a)),a.type===Mi&&(a.patchFlag===-1&&(a=i[e]=Qi(a)),a.el=t.el),a.type===Ni&&!a.el&&(a.el=t.el)}}function Ti(e){let t=e.slice(),n=[0],r,i,a,o,s,c=e.length;for(r=0;r<c;r++){let c=e[r];if(c!==0){if(i=n[n.length-1],e[i]<c){t[r]=i,n.push(r);continue}for(a=0,o=n.length-1;a<o;)s=a+o>>1,e[n[s]]<c?a=s+1:o=s;c<e[n[a]]&&(a>0&&(t[r]=n[a-1]),n[a]=r)}}for(a=n.length,o=n[a-1];a-->0;)n[a]=o,o=t[o];return n}function Ei(e){let t=e.subTree.component;if(t)return t.asyncDep&&!t.asyncResolved?t:Ei(t)}function Di(e){if(e)for(let t=0;t<e.length;t++)e[t].flags|=8}function Oi(e){if(e.placeholder)return e.placeholder;let t=e.component;if(t)return Oi(t.subTree);let n=e.suspense;return n&&n.activeBranch?Oi(n.activeBranch):null}var ki=e=>e.__isSuspense,Ai=Symbol(`_deferredEnter`);function ji(e,t){t&&t.pendingBranch?d(e)?t.effects.push(...e):t.effects.push(e):vn(e)}var W=Symbol.for(`v-fgt`),Mi=Symbol.for(`v-txt`),Ni=Symbol.for(`v-cmt`),Pi=Symbol.for(`v-stc`),Fi=[],G=null;function Ii(e=!1){Fi.push(G=e?null:[])}function Li(){Fi.pop(),G=Fi[Fi.length-1]||null}var Ri=1;function zi(e,t=!1){Ri+=e,e<0&&G&&t&&(G.hasOnce=!0)}function Bi(e){return e.dynamicChildren=Ri>0?G||n:null,Li(),Ri>0&&G&&G.push(e),e}function Vi(e,t,n,r,i,a){return Bi(K(e,t,n,r,i,a,!0))}function Hi(e,t,n,r,i){return Bi(q(e,t,n,r,i,!0))}function Ui(e){return e?e.__v_isVNode===!0:!1}function Wi(e,t){return e.type===t.type&&e.key===t.key}var Gi=({key:e})=>e??null,Ki=({ref:e,ref_key:t,ref_for:n})=>(typeof e==`number`&&(e=``+e),e==null?null:g(e)||L(e)||h(e)?{i:V,r:e,k:t,f:!!n}:e);function K(e,t=null,n=null,r=0,i=null,a=e===W?0:1,o=!1,s=!1){let c={__v_isVNode:!0,__v_skip:!0,type:e,props:t,key:t&&Gi(t),ref:t&&Ki(t),scopeId:Tn,slotScopeIds:null,children:n,component:null,suspense:null,ssContent:null,ssFallback:null,dirs:null,transition:null,el:null,anchor:null,target:null,targetStart:null,targetAnchor:null,staticCount:0,shapeFlag:a,patchFlag:r,dynamicProps:i,dynamicChildren:null,appContext:null,ctx:V};return s?($i(c,n),a&128&&e.normalize(c)):n&&(c.shapeFlag|=g(n)?8:16),Ri>0&&!o&&G&&(c.patchFlag>0||a&6)&&c.patchFlag!==32&&G.push(c),c}var q=qi;function qi(e,t=null,n=null,r=0,i=null,a=!1){if(e&&e!==gr||(e=Ni),Ui(e)){let r=Yi(e,t,!0);return n&&$i(r,n),Ri>0&&!a&&G&&(r.shapeFlag&6?G[G.indexOf(e)]=r:G.push(r)),r.patchFlag=-2,r}if(Sa(e)&&(e=e.__vccOpts),t){t=Ji(t);let{class:e,style:n}=t;e&&!g(e)&&(t.class=me(e)),v(n)&&(Ht(n)&&!d(n)&&(n=s({},n)),t.style=ue(n))}let o=g(e)?1:ki(e)?128:Rn(e)?64:v(e)?4:h(e)?2:0;return K(e,t,n,r,i,o,a,!0)}function Ji(e){return e?Ht(e)?s({},e):ri(e)?s({},e[_a]||e):e:null}function Yi(e,t,n=!1,r=!1){let{props:i,ref:a,patchFlag:o,children:s,transition:c}=e,l=t?ea(i||{},t):i,u={__v_isVNode:!0,__v_skip:!0,type:e.type,props:l,key:l&&Gi(l),ref:t&&t.ref?n&&a?d(a)?a.concat(Ki(t)):[a,Ki(t)]:Ki(t):a,scopeId:e.scopeId,slotScopeIds:e.slotScopeIds,children:s,target:e.target,targetStart:e.targetStart,targetAnchor:e.targetAnchor,staticCount:e.staticCount,shapeFlag:e.shapeFlag,patchFlag:t&&e.type!==W?o===-1?16:o|16:o,dynamicProps:e.dynamicProps,dynamicChildren:e.dynamicChildren,appContext:e.appContext,dirs:e.dirs,transition:c,component:e.component,suspense:e.suspense,ssContent:e.ssContent&&Yi(e.ssContent),ssFallback:e.ssFallback&&Yi(e.ssFallback),placeholder:e.placeholder,el:e.el,anchor:e.anchor,ctx:e.ctx,ce:e.ce,cacheIndex:e.cacheIndex};return c&&r&&Hn(u,c.clone(u)),u}function J(e=` `,t=0){return q(Mi,null,e,t)}function Xi(e,t){let n=q(Pi,null,e);return n.staticCount=t,n}function Zi(e){return e==null||typeof e==`boolean`?q(Ni):d(e)?q(W,null,e.slice()):Ui(e)?Qi(e):q(Mi,null,String(e))}function Qi(e){return e.el===null&&e.patchFlag!==-1||e.memo?e:Yi(e)}function $i(e,t){let n=0,{shapeFlag:r}=e;if(t==null)t=null;else if(d(t))n=16;else if(typeof t==`object`){if(r&65){let n=t.default;n&&(n._c&&(n._d=!1),$i(e,n()),n._c&&(n._d=!0));return}{n=32;let r=t._;!r&&!ri(t)?t._ctx=V:r===3&&V&&(V.slots._===1?t._=1:(t._=2,e.patchFlag|=1024))}}else if(h(t)){if(r&65){$i(e,{default:t});return}t={default:t,_ctx:V},n=32}else t=String(t),r&64?(n=16,t=[J(t)]):n=8;e.children=t,e.shapeFlag|=n}function ea(...e){let t={};for(let n=0;n<e.length;n++){let r=e[n];for(let e in r)if(e===`class`)t.class!==r.class&&(t.class=me([t.class,r.class]));else if(e===`style`)t.style=ue([t.style,r.style]);else if(a(e)){let n=t[e],i=r[e];i&&n!==i&&!(d(n)&&n.includes(i))?t[e]=n?[].concat(n,i):i:i==null&&n==null&&!o(e)&&(t[e]=i)}else e!==``&&(t[e]=r[e])}return t}function ta(e,t,n,r=null){R(e,t,7,[n,r])}var na=Rr(),ra=0;function ia(){return ra}function aa(e,n,r){let i=e.type,a=(n?n.appContext:e.appContext)||na,o={uid:ra++,vnode:e,type:i,parent:n,appContext:a,root:null,next:null,subTree:null,effect:null,update:null,job:null,scope:new we(!0),render:null,proxy:null,exposed:null,exposeProxy:null,withProxy:null,provides:n?n.provides:Object.create(a.provides),ids:n?n.ids:[``,0,0],accessCache:null,renderCache:[],components:null,directives:null,propsOptions:li(i,a),emitsOptions:Gr(i,a),emit:null,emitted:null,propsDefaults:t,inheritAttrs:i.inheritAttrs,ctx:t,data:t,props:t,attrs:t,slots:t,refs:t,setupState:t,setupContext:null,suspense:r,suspenseId:r?r.pendingId:0,asyncDep:null,asyncResolved:!1,isMounted:!1,isUnmounted:!1,isDeactivated:!1,bc:null,c:null,bm:null,m:null,bu:null,u:null,um:null,bum:null,da:null,a:null,rtg:null,rtc:null,ec:null,sp:null};return o.ctx={_:o},o.root=n?n.root:o,o.emit=Ur.bind(null,o),e.ce&&e.ce(o),o}var Y=null,oa=()=>Y||V,sa,ca;{let e=le(),t=(t,n)=>{let r;return(r=e[t])||(r=e[t]=[]),r.push(n),e=>{r.length>1?r.forEach(t=>t(e)):r[0](e)}};sa=t(`__VUE_INSTANCE_SETTERS__`,e=>Y=e),ca=t(`__VUE_SSR_SETTERS__`,e=>fa=e)}var la=e=>{let t=Y;return sa(e),e.scope.on(),()=>{e.scope.off(),sa(t)}},ua=()=>{Y&&Y.scope.off(),sa(null)};function da(e){return e.vnode.shapeFlag&4}var fa=!1;function pa(e,t=!1,n=!1){t&&ca(t);let{props:r,children:i}=e.vnode,a=da(e);ii(e,r,a,t),_i(e,i,n||t);let o=a?ma(e,t):void 0;return t&&ca(!1),o}function ma(e,t){let n=e.type;e.accessCache=Object.create(null),e.proxy=new Proxy(e.ctx,Sr);let{setup:r}=n;if(r){Ue();let n=e.setupContext=r.length>1?ya(e):null,i=la(e),a=on(r,e,0,[e.props,n]),o=y(a);if(We(),i(),(o||e.sp)&&!Xn(e)&&Gn(e),o){if(a.then(ua,ua),t)return a.then(n=>{ca(!0);try{ha(e,n,t)}finally{ca(!1)}}).catch(t=>{sn(t,e,0,void 0,!0),e.ssrRender=(e,t)=>t(`<!---->`)});e.asyncDep=a}else ha(e,a,t)}else ga(e,t)}function ha(e,t,n){h(t)?e.type.__ssrInlineRender?e.ssrRender=t:e.render=t:v(t)&&(e.setupState=Xt(t)),ga(e,n)}function ga(e,t,n){let i=e.type;e.render||=i.render||r;{let t=la(e);Ue();try{Tr(e)}finally{We(),t()}}}var _a=Symbol(),va={get(e,t){return N(e,`get`,``),t===_a?e:e[t]}};function ya(e){return{attrs:new Proxy(e.attrs,va),slots:e.slots,emit:e.emit,expose:t=>{e.exposed=t||{}}}}function ba(e){return e.exposed?e.exposeProxy||=new Proxy(Xt(Ut(e.exposed)),{get(t,n){if(n in t)return t[n];if(n in br)return br[n](e)},has(e,t){return t in e||t in br}}):e.proxy}function xa(e,t=!0){return h(e)?e.displayName||e.name:e.name||t&&e.__name}function Sa(e){return h(e)&&`__vccOpts`in e}var X=(e,t)=>Qt(e,t,fa);function Ca(e,t,n){try{zi(-1);let r=arguments.length;return r===2?v(t)&&!d(t)?Ui(t)?q(e,null,[t]):q(e,t):q(e,null,t):(r>3?n=Array.prototype.slice.call(arguments,2):r===3&&Ui(n)&&(n=[n]),q(e,t,n))}finally{zi(1)}}var wa=`3.5.47`,Ta=void 0,Ea=typeof window<`u`&&window.trustedTypes;if(Ea)try{Ta=Ea.createPolicy(`vue`,{createHTML:e=>e})}catch{}var Da=Ta?e=>Ta.createHTML(e):e=>e,Oa=`http://www.w3.org/2000/svg`,ka=`http://www.w3.org/1998/Math/MathML`,Aa=typeof document<`u`?document:null,ja=Aa&&Aa.createElement(`template`),Ma={insert:(e,t,n)=>{t.insertBefore(e,n||null)},remove:e=>{let t=e.parentNode;t&&t.removeChild(e)},createElement:(e,t,n,r)=>{let i=t===`svg`?Aa.createElementNS(Oa,e):t===`mathml`?Aa.createElementNS(ka,e):n?Aa.createElement(e,{is:n}):Aa.createElement(e);return e===`select`&&r&&r.multiple!=null&&i.setAttribute(`multiple`,r.multiple),i},createText:e=>Aa.createTextNode(e),createComment:e=>Aa.createComment(e),setText:(e,t)=>{e.nodeValue=t},setElementText:(e,t)=>{e.textContent=t},parentNode:e=>e.parentNode,nextSibling:e=>e.nextSibling,querySelector:e=>Aa.querySelector(e),setScopeId(e,t){e.setAttribute(t,``)},insertStaticContent(e,t,n,r,i,a){let o=n?n.previousSibling:t.lastChild;if(i&&(i===a||i.nextSibling))for(;t.insertBefore(i.cloneNode(!0),n),i!==a&&(i=i.nextSibling););else{ja.innerHTML=Da(r===`svg`?`<svg>${e}</svg>`:r===`mathml`?`<math>${e}</math>`:e);let i=ja.content;if(r===`svg`||r===`mathml`){let e=i.firstChild;for(;e.firstChild;)i.appendChild(e.firstChild);i.removeChild(e)}t.insertBefore(i,n)}return[o?o.nextSibling:t.firstChild,n?n.previousSibling:t.lastChild]}},Na=Symbol(`_vtc`);function Pa(e,t,n){let r=e[Na];r&&(t=(t?[t,...r]:[...r]).join(` `)),t==null?e.removeAttribute(`class`):n?e.setAttribute(`class`,t):e.className=t}var Fa=Symbol(`_vod`),Ia=Symbol(`_vsh`),La=Symbol(``),Ra=/(?:^|;)\s*display\s*:/;function za(e,t,n){let r=e.style,i=g(n),a=!1;if(n&&!i){if(t){if(g(t))for(let e of t.split(`;`)){let t=e.slice(0,e.indexOf(`:`)).trim();n[t]??Va(r,t,``)}else for(let e in t)n[e]??Va(r,e,``)}for(let i in n){i===`display`&&(a=!0);let o=n[i];o==null?Va(r,i,``):Ga(e,i,!g(t)&&t?t[i]:void 0,o)||Va(r,i,o)}}else if(i){if(t!==n){let e=r[La];e&&(n+=`;`+e),r.cssText=n,a=Ra.test(n)}}else t&&e.removeAttribute(`style`);Fa in e&&(i&&t===n||(e[Fa]=a?r.display:``),e[Ia]&&(r.display=`none`))}var Ba=/\s*!important$/;function Va(e,t,n){if(d(n))n.forEach(n=>Va(e,t,n));else if(n??=``,t.startsWith(`--`))Ba.test(n)?e.setProperty(t,n.replace(Ba,``),`important`):e.setProperty(t,n);else{let r=Wa(e,t);Ba.test(n)?e.setProperty(D(r),n.replace(Ba,``),`important`):e[r]=n}}var Ha=[`Webkit`,`Moz`,`ms`],Ua={};function Wa(e,t){let n=Ua[t];if(n)return n;let r=E(t);if(r!==`filter`&&r in e)return Ua[t]=r;r=ie(r);for(let n=0;n<Ha.length;n++){let i=Ha[n]+r;if(i in e)return Ua[t]=i}return t}function Ga(e,t,n,r){return e.tagName===`TEXTAREA`&&(t===`width`||t===`height`)&&g(r)&&n===r}var Ka=`http://www.w3.org/1999/xlink`;function qa(e,t,n,r,i,a=ge(t)){r&&t.startsWith(`xlink:`)?n==null?e.removeAttributeNS(Ka,t.slice(6,t.length)):e.setAttributeNS(Ka,t,n):n==null||a&&!_e(n)?e.removeAttribute(t):e.setAttribute(t,a?``:_(n)?String(n):n)}function Ja(e,t,n,r,i){if(t===`innerHTML`||t===`textContent`){n!=null&&(e[t]=t===`innerHTML`?Da(n):n);return}let a=e.tagName;if(t===`value`&&a!==`PROGRESS`&&!a.includes(`-`)){let r=a===`OPTION`?e.getAttribute(`value`)||``:e.value,i=n==null?e.type===`checkbox`?`on`:``:String(n);r===i&&`_value`in e||(e.value=i),n??e.removeAttribute(t),e._value=n;return}let o=!1;if(n===``||n==null){let r=typeof e[t];r===`boolean`?n=_e(n):n==null&&r===`string`?(n=``,o=!0):r===`number`&&(n=0,o=!0)}try{e[t]=n}catch{}o&&e.removeAttribute(i||t)}function Ya(e,t,n,r){e.addEventListener(t,n,r)}function Xa(e,t,n,r){e.removeEventListener(t,n,r)}var Za=Symbol(`_vei`);function Qa(e,t,n,r,i=null){let a=e[Za]||(e[Za]={}),o=a[t];if(r&&o)o.value=r;else{let[n,s]=to(t);r?Ya(e,n,a[t]=ao(r,i),s):o&&(Xa(e,n,o,s),a[t]=void 0)}}var $a=/(Once|Passive|Capture)$/,eo=/^on:?(?:Once|Passive|Capture)$/;function to(e){let t,n;for(;(n=e.match($a))&&!eo.test(e);)t||={},e=e.slice(0,e.length-n[1].length),t[n[1].toLowerCase()]=!0;return[e[2]===`:`?e.slice(3):D(e.slice(2)),t]}var no=0,ro=Promise.resolve(),io=()=>no||=(ro.then(()=>no=0),Date.now());function ao(e,t){let n=e=>{if(!e._vts)e._vts=Date.now();else if(e._vts<=n.attached)return;let r=n.value;if(d(r)){let n=e.stopImmediatePropagation;e.stopImmediatePropagation=()=>{n.call(e),e._stopped=!0};let i=r.slice(),a=[e];for(let n=0;n<i.length&&!e._stopped;n++){let e=i[n];e&&R(e,t,5,a)}}else R(r,t,5,[e])};return n.value=e,n.attached=io(),n}var oo=e=>e.charCodeAt(0)===111&&e.charCodeAt(1)===110&&e.charCodeAt(2)>96&&e.charCodeAt(2)<123,so=(e,t,n,r,i,s)=>{let c=i===`svg`;t===`class`?Pa(e,r,c):t===`style`?za(e,n,r):a(t)?o(t)||Qa(e,t,n,r,s):(t[0]===`.`?(t=t.slice(1),1):t[0]===`^`?(t=t.slice(1),0):co(e,t,r,c))?(Ja(e,t,r),e.tagName.includes(`-`)||t!==`value`&&t!==`checked`&&t!==`selected`||qa(e,t,r,c,s,t!==`value`)):e._isVueCE&&(lo(e,t)||e._def.__asyncLoader&&(/[A-Z]/.test(t)||!g(r)))?Ja(e,E(t),r,s,t):(t===`true-value`?e._trueValue=r:t===`false-value`&&(e._falseValue=r),qa(e,t,r,c))};function co(e,t,n,r){if(r)return!!(t===`innerHTML`||t===`textContent`||t in e&&oo(t)&&h(n));if(t===`spellcheck`||t===`draggable`||t===`translate`||t===`autocorrect`||t===`sandbox`&&e.tagName===`IFRAME`||t===`form`||t===`list`&&e.tagName===`INPUT`||t===`type`&&e.tagName===`TEXTAREA`)return!1;if(t===`width`||t===`height`){let t=e.tagName;if(t===`IMG`||t===`VIDEO`||t===`CANVAS`||t===`SOURCE`)return!1}return oo(t)&&g(n)?!1:t in e}function lo(e,t){let n=e._def.props;if(!n)return!1;let r=E(t);return Array.isArray(n)?n.some(e=>E(e)===r):Object.keys(n).some(e=>E(e)===r)}var uo=s({patchProp:so},Ma),fo;function po(){return fo||=yi(uo)}var mo=((...e)=>{let t=po().createApp(...e),{mount:n}=t;return t.mount=e=>{let r=go(e);if(!r)return;let i=t._component;h(i)||i.render||i.template||(i.template=r.innerHTML),r.nodeType===1&&(r.textContent=``);let a=n(r,!1,ho(r));return r instanceof Element&&(r.removeAttribute(`v-cloak`),r.setAttribute(`data-v-app`,``)),a},t});function ho(e){if(e instanceof SVGElement)return`svg`;if(typeof MathMLElement==`function`&&e instanceof MathMLElement)return`mathml`}function go(e){return g(e)?document.querySelector(e):e}var _o=(e,t)=>{let n=e.__vccOpts||e;for(let[e,r]of t)n[e]=r;return n},vo={};function yo(e,t){let n=hr(`RouterView`);return Ii(),Hi(n)}var bo=_o(vo,[[`render`,yo]]),xo=e=>e.startsWith(`/`);function So(e){return typeof e==`object`||`displayName`in e||`props`in e||`__vccOpts`in e}function Co(e){return e.__esModule||e[Symbol.toStringTag]===`Module`||e.default&&So(e.default)}var Z=Object.assign;function wo(e,t){let n={};for(let r in t){let i=t[r];n[r]=Q(i)?i.map(e):e(i)}return n}var To=()=>{},Q=Array.isArray;function Eo(e,t){let n={};for(let r in e)n[r]=r in t?t[r]:e[r];return n}var Do=Symbol(``);function Oo(e,t){return Z(Error(),{type:e,[Do]:!0},t)}function ko(e,t){return e instanceof Error&&Do in e&&(t==null||!!(e.type&t))}var Ao=Symbol(``),jo=Symbol(``),Mo=Symbol(``),No=Symbol(``),Po=Symbol(``),Fo=Symbol(``),Io=typeof document<`u`,Lo=/#/g,Ro=/&/g,zo=/\//g,Bo=/=/g,Vo=/\?/g,Ho=/\+/g,Uo=/'/g,Wo=/%5B/g,Go=/%5D/g,Ko=/%5E/g,qo=/%60/g,Jo=/%7B/g,Yo=/%7C/g,Xo=/%7D/g,Zo=/%20/g;function Qo(e){return e==null?``:encodeURI(``+e).replace(Yo,`|`).replace(Wo,`[`).replace(Go,`]`)}function $o(e){return Qo(e).replace(Jo,`{`).replace(Xo,`}`).replace(Ko,`^`)}function es(e){return Qo(e).replace(Ho,`%2B`).replace(Zo,`+`).replace(Lo,`%23`).replace(Ro,`%26`).replace(Uo,`%27`).replace(qo,"`").replace(Jo,`{`).replace(Xo,`}`).replace(Ko,`^`)}function ts(e){return es(e).replace(Bo,`%3D`)}function ns(e){return Qo(e).replace(Lo,`%23`).replace(Vo,`%3F`)}function rs(e){return ns(e).replace(zo,`%2F`)}function is(e){if(e==null)return null;try{return decodeURIComponent(``+e)}catch{}return``+e}var as=/\/$/,os=e=>e.replace(as,``);function ss(e,t,n=`/`){let r,i={},a=``,o=``,s=t.indexOf(`#`),c=t.indexOf(`?`);return c=s>=0&&c>s?-1:c,c>=0&&(r=t.slice(0,c),a=t.slice(c,s>0?s:t.length),i=e(a.slice(1))),s>=0&&(r??=t.slice(0,s),o=t.slice(s,t.length)),r=hs(r??t,n),{fullPath:r+a+o,path:r,query:i,hash:is(o)}}function cs(e,t){let n=t.query?e(t.query):``;return t.path+(n&&`?`)+n+(t.hash||``)}function ls(e,t){return!t||!e.toLowerCase().startsWith(t.toLowerCase())?e:e.slice(t.length)||`/`}function us(e,t,n){let r=t.matched.length-1,i=n.matched.length-1;return r>-1&&r===i&&ds(t.matched[r],n.matched[i])&&fs(t.params,n.params)&&e(t.query)===e(n.query)&&t.hash===n.hash}function ds(e,t){return(e.aliasOf||e)===(t.aliasOf||t)}function fs(e,t){if(Object.keys(e).length!==Object.keys(t).length)return!1;for(var n in e)if(!ps(e[n],t[n]))return!1;return!0}function ps(e,t){return Q(e)?ms(e,t):Q(t)?ms(t,e):(e&&e.valueOf())===(t&&t.valueOf())}function ms(e,t){return Q(t)?e.length===t.length&&e.every((e,n)=>e===t[n]):e.length===1&&e[0]===t}function hs(e,t){if(xo(e))return e;if(!e)return t;let n=t.split(`/`),r=e.split(`/`),i=r[r.length-1];(i===`..`||i===`.`)&&r.push(``);let a=n.length-1,o,s;for(o=0;o<r.length;o++)if(s=r[o],s!==`.`){if(s===`..`)a>1&&a--;else break}return n.slice(0,a).join(`/`)+`/`+r.slice(o).join(`/`)}var $={path:`/`,name:void 0,params:{},query:{},hash:``,fullPath:`/`,matched:[],meta:{},redirectedFrom:void 0};function gs(e){let t={};for(let n in $)Object.defineProperty(t,n,{get:()=>e.value[n],enumerable:!0});return Lt(t)}function _s(e){return typeof e==`string`||e&&typeof e==`object`}function vs(e){return typeof e==`string`||typeof e==`symbol`}function ys(e){let t=An(Mo),n=An(No),r=X(()=>{let n=Jt(e.to);return t.resolve(n)}),i=X(()=>{let{matched:e}=r.value,{length:t}=e,i=e[t-1],a=n.matched;if(!i||!a.length)return-1;let o=a.findIndex(ds.bind(null,i));if(o>-1)return o;let s=Ts(e[t-2]);return t>1&&Ts(i)===s&&a[a.length-1].path!==s?a.findIndex(ds.bind(null,e[t-2])):o}),a=X(()=>i.value>-1&&ws(n.params,r.value.params)),o=X(()=>i.value>-1&&i.value===n.matched.length-1&&fs(n.params,r.value.params));function s(n={}){if(Cs(n)){n.preventDefault?.();let r=t[Jt(e.replace)?`replace`:`push`](Jt(e.to)).catch(To);return e.viewTransition&&typeof document<`u`&&`startViewTransition`in document&&document.startViewTransition(()=>r),r}return Promise.resolve()}return{route:r,href:X(()=>r.value.href),isActive:a,isExactActive:o,navigate:s}}function bs(e){return e.length===1?e[0]:e}var xs=Wn({name:`RouterLink`,compatConfig:{MODE:3},props:{to:{type:[String,Object],required:!0},replace:Boolean,activeClass:String,exactActiveClass:String,custom:Boolean,ariaCurrentValue:{type:String,default:`page`},viewTransition:Boolean},useLink:ys,setup(e,{slots:t}){let n=It(ys(e)),{options:r}=An(Mo),i=X(()=>({[Es(e.activeClass,r.linkActiveClass,`router-link-active`)]:n.isActive,[Es(e.exactActiveClass,r.linkExactActiveClass,`router-link-exact-active`)]:n.isExactActive}));return()=>{let r=t.default&&bs(t.default(n));return e.custom?r:Ca(`a`,{"aria-current":n.isExactActive?e.ariaCurrentValue:null,href:n.href,onClick:n.navigate,class:i.value},r)}}}),Ss=/\b_blank\b/i;function Cs(e,t=e.currentTarget){return!(e.metaKey||e.altKey||e.ctrlKey||e.shiftKey||e.defaultPrevented||e.button||Ss.test(t?.getAttribute?.(`target`)||``))}function ws(e,t){for(let n in t){let r=t[n],i=e[n];if(Q(r)){if(!Q(i)||i.length!==r.length||r.some((e,t)=>e.valueOf()!==i[t].valueOf()))return!1}else if(r!==i)return!1}return!0}function Ts(e){return e?e.aliasOf?e.aliasOf.path:e.path:``}var Es=(e,t,n)=>e??t??n;function Ds(e){if(!e){if(Io){let t=document.querySelector(`base`);e=t&&t.getAttribute(`href`)||`/`,e=e.replace(/^\w+:\/\/[^/]+/,``)}else e=`/`}return e[0]!==`/`&&e[0]!==`#`&&(e=`/`+e),os(e)}var Os=/^[^#]+#/;function ks(e,t){return e.replace(Os,`#`)+t}function As(e,t){let n=document.documentElement.getBoundingClientRect(),r=e.getBoundingClientRect();return{behavior:t.behavior,left:r.left-n.left-(t.left||0),top:r.top-n.top-(t.top||0)}}function js(e){let t;if(`el`in e){let n=e.el,r=typeof n==`string`&&n.startsWith(`#`),i=typeof n==`string`?r?document.getElementById(n.slice(1)):document.querySelector(n):n;if(!i)return;t=As(i,e)}else t=e;`scrollBehavior`in document.documentElement.style?window.scrollTo(t):window.scrollTo(t.left==null?window.scrollX:t.left,t.top==null?window.scrollY:t.top)}var Ms=`vue-router:scroll`;function Ns(){try{return Z({},JSON.parse(sessionStorage[Ms]))}catch{return{}}}var Ps=Ns();function Fs(){try{sessionStorage[Ms]=JSON.stringify(Ps)}catch{}}function Is(e,t){return(history.state?history.state.position-t:-1)+e}function Ls(e,t=0){history.scrollRestoration===`manual`&&(Ps[Is(e,t)]={left:window.scrollX,top:window.scrollY},Fs())}function Rs(e){let t=Is(e,0),n=Ps[t];return delete Ps[t],Fs(),n}function zs(e,t=!1){for(let n in Ps){let r=parseInt(n,10);(r===e||!t&&r>e)&&delete Ps[n]}Fs()}function Bs(e){let t={};if(e===``||e===`?`)return t;let n=(e[0]===`?`?e.slice(1):e).split(`&`);for(let e=0;e<n.length;++e){let r=n[e].replace(Ho,` `),i=r.indexOf(`=`),a=is(i<0?r:r.slice(0,i)),o=i<0?null:is(r.slice(i+1));if(a in t){let e=t[a];Q(e)||(e=t[a]=[e]),e.push(o)}else t[a]=o}return t}function Vs(e){let t=``;for(let n in e){let r=e[n];n=ts(n),r==null?r!==void 0&&(t+=(t.length?`&`:``)+n):(Q(r)?r.map(e=>e&&es(e)):[r&&es(r)]).forEach(e=>{e!==void 0&&(t+=(t.length?`&`:``)+n,e!=null&&(t+=`=`+e))})}return t}function Hs(e){let t={};for(let n in e){let r=e[n];r!==void 0&&(t[n]=Q(r)?r.map(e=>e==null?null:``+e):r==null?r:``+r)}return t}function Us(){let e=[];function t(t){return e.push(t),()=>{let n=e.indexOf(t);n>-1&&e.splice(n,1)}}function n(){e=[]}return{add:t,list:()=>e.slice(),reset:n}}function Ws(e,t,n,r,i,a=e=>e()){let o=r&&(r.enterCallbacks[i]=r.enterCallbacks[i]||[]);return()=>new Promise((s,c)=>{let l=e=>{e===!1?c(Oo(4,{from:n,to:t})):e instanceof Error?c(e):_s(e)?c(Oo(2,{from:t,to:e})):(o&&r.enterCallbacks[i]===o&&typeof e==`function`&&o.push(e),s())},u=a(()=>e.call(r?r.instances[i]:void 0,t,n,l)),d=Promise.resolve(u);e.length<3&&(d=d.then(l)),d.catch(e=>c(e))})}function Gs(e,t){return e.__vapor?void 0:(e.__vccOpts||e)[t]}function Ks(e,t,n,r,i=e=>e()){let a=[];for(let o of e)for(let e in o.components){let s=o.components[e];if(t===`beforeRouteEnter`||o.instances[e]){if(So(s)){let c=Gs(s,t);c&&a.push(Ws(c,n,r,o,e,i))}else{let c=s();a.push(()=>c.then(a=>{if(!a)throw Error(`Couldn't resolve component "${e}" at "${o.path}"`);let s=Co(a)?a.default:a;o.mods[e]=a,o.components[e]=s;let c=Gs(s,t);return c&&Ws(c,n,r,o,e,i)()}))}}}return a}function qs(e,t){let n=[],r=[],i=[],a=Math.max(t.matched.length,e.matched.length);for(let o=0;o<a;o++){let a=t.matched[o];a&&(e.matched.find(e=>ds(e,a))?r.push(a):n.push(a));let s=e.matched[o];s&&(t.matched.find(e=>ds(e,s))||i.push(s))}return[n,r,i]}var Js={name:{type:String,default:`default`},route:Object};function Ys(e){let t=An(Po),n=X(()=>e.route||t.value),r=An(jo,0),i=X(()=>{let e=Jt(r),{matched:t}=n.value,i;for(;(i=t[e])&&!i.components;)e++;return e}),a=X(()=>n.value.matched[i.value]);kn(jo,X(()=>i.value+1)),kn(Ao,a),kn(Po,n),kn(No,gs(n));let o=new Set;kn(Fo,o);let s=Gt(),c=$;return Nn(()=>[s.value,a.value,e.name],([e,t,n],[r,i,a])=>{t&&i&&i!==t&&e&&e===r&&(t.leaveGuards.size||(t.leaveGuards=i.leaveGuards),t.updateGuards.size||(t.updateGuards=i.updateGuards)),!e||!t||i&&ds(t,i)&&r||(t.enterCallbacks[n]||[]).forEach(t=>t(e))},{flush:`post`}),[n,a,s,e=>{if(c!==e&&n.value===e){let t=c;c=e;for(let n of o)n(e,t)}}]}var Xs=Wn({name:`RouterView`,inheritAttrs:!1,props:Js,compatConfig:{MODE:3},setup(e,{attrs:t,slots:n}){let[r,i,a,o,s]=Ys(e),{app:c}=oa().appContext;return()=>{let s=r.value,l=e.name,u=i.value,d=u&&u.components[l];if(!d)return Zs(n.default,{Component:d,route:s});let f=e=>{u.instances[l]=a.value,mn(()=>{for(;!e.el&&e.component;)e=e.component.subTree;e.el?.getRootNode()===c._container.getRootNode()&&o(s)})},p=u.props[l],m=Ca(d,Z({},p?p===!0?s.params:typeof p==`function`?p(s):p:null,t,{onVnodeUnmounted:e=>{e.component.isUnmounted&&(u.instances[l]=null)},onVnodeMounted:f,onVnodeUpdated:f,ref:a}));return Zs(n.default,{Component:m,route:s})||m}}});function Zs(e,t){if(!e)return null;let n=e(t);return n.length===1?n[0]:n}var Qs=Xs;function $s(e,t){let{pathname:n,search:r,hash:i}=t,a=e.indexOf(`#`);if(a>-1){let t=i.includes(e.slice(a))?e.slice(a).length:1,n=i.slice(t);return n[0]!==`/`&&(n=`/`+n),ls(n,``)}return ls(n,e)+r+i}function ec(e,t,n,r){let i=[],a=[],o=null,s=({state:a})=>{let s=$s(e,location),c=n.value,l=t.value,u=0;if(a){if(n.value=s,t.value=a,o&&o===c){o=null;return}u=l?a.position-l.position:0}else r(s);i.forEach(e=>{e(n.value,c,{delta:u,type:`pop`,direction:u?u>0?`forward`:`back`:``})})};function c(){o=n.value}function l(e){i.push(e);let t=()=>{let t=i.indexOf(e);t>-1&&i.splice(t,1)};return a.push(t),t}function u(){Ls(n.value)}function d(){for(let e of a)e();a=[],window.removeEventListener(`popstate`,s),window.removeEventListener(`pagehide`,u)}return window.addEventListener(`popstate`,s),window.addEventListener(`pagehide`,u),{pauseListeners:c,listen:l,destroy:d}}function tc(e,t,n,r=!1){return{back:e,current:t,forward:n,replaced:r,position:window.history.length}}function nc(e){let{history:t,location:n}=window,r={value:$s(e,n)},i={value:t.state};i.value||a(r.value,{back:null,current:r.value,forward:null,position:t.length-1,replaced:!0},!0);function a(r,a,o){let s=e.indexOf(`#`),c=s>-1?(n.host&&document.querySelector(`base`)?e:e.slice(s))+r:`/.`+e+r;try{t[o?`replaceState`:`pushState`](a,``,c),i.value=a}catch(e){console.error(e),n[o?`replace`:`assign`](c)}}function o(e,n){let o=Z({},t.state,tc(i.value.back,e,i.value.forward,!0),n,{position:i.value.position});a(e,o,!0),zs(o.position,!0),r.value=e}function s(e,n){let o=Z({},i.value,t.state,{forward:e});a(o.current,o,!0),zs(o.position),Ls(o.current),a(e,Z({},tc(r.value,e,null),{position:o.position+1},n),!1),r.value=e}return{location:r,state:i,push:s,replace:o}}function rc(e){e=Ds(e);let t=nc(e),n=ec(e,t.state,t.location,t.replace);function r(e,t=!0){t||n.pauseListeners(),history.go(e)}let i=Z({location:``,base:e,go:r,createHref:ks.bind(null,e)},t,n);return Object.defineProperty(i,"location",{enumerable:!0,get:()=>t.location.value}),Object.defineProperty(i,"state",{enumerable:!0,get:()=>t.state.value}),i}var ic={type:0,value:``},ac=/[a-zA-Z0-9_]/;function oc(e){if(!e)return[[]];if(e===`/`)return[[ic]];if(!xo(e))throw Error(`Invalid path "${e}"`);function t(e){throw Error(`ERR (${n})/"${l}": ${e}`)}let n=0,r=n,i=[],a;function o(){a&&i.push(a),a=[]}let s=0,c,l=``,u=``;function d(){if(!l)return;let r=a[a.length-1];if(r?.type===1&&r.repeatable)throw SyntaxError(`Invalid path "${e}"`);if(n===0)a.push({type:0,value:l});else if(n===1||n===2||n===3){if(a.length&&(c===`*`||c===`+`))throw SyntaxError(`Invalid path "${e}"`);a.push({type:1,value:l,regexp:u,repeatable:c===`*`||c===`+`,optional:c===`*`||c===`?`})}else t(`Invalid state to consume buffer`);l=``}function f(){l+=c}for(;s<e.length;)switch(c=e[s++],n){case 0:c===`\\`?(r=n,n=4):c===`/`?(l&&d(),o()):c===`:`?(d(),n=1):f();break;case 4:f(),n=r;break;case 1:c===`(`?n=2:ac.test(c)?f():(d(),n=0,c!==`*`&&c!==`?`&&c!==`+`&&s--);break;case 2:c===`)`?u[u.length-1]==`\\`?u=u.slice(0,-1)+c:n=3:u+=c;break;case 3:d(),n=0,c!==`*`&&c!==`?`&&c!==`+`&&s--,u=``;break;default:t(`Unknown state`)}return n===2&&t(`Unfinished custom RegExp for param "${l}"`),d(),o(),i}var sc=`[^/]+?`,cc={sensitive:!1,strict:!1,start:!0,end:!0},lc=/[.+*?^${}()[\]/\\|]/g;function uc(e,t){let n=Z({},cc,t),r=[],i=n.start?`^`:``,a=[],o=e.some(e=>e.some(e=>e.type===1&&/\\[1-9k]/.test(e.regexp||``)));for(let t of e){let e=t.length?[]:[90];n.strict&&!t.length&&(i+=`/`);for(let r=0;r<t.length;r++){let s=t[r],c=40+(n.sensitive?.25:0);if(s.type===0)r||(i+=`/`),i+=s.value.replace(lc,`\\$&`),c+=40;else if(s.type===1){let{value:e,repeatable:n,optional:l,regexp:u}=s;a.push({name:e,repeatable:n,optional:l});let d=u||sc;if(d!==sc){c+=10;try{RegExp(`(${d})`)}catch(t){throw Error(`Invalid custom RegExp for param "${e}" (${d}): `+t.message)}}let f=n&&d!==`.+`&&d!==`.*`?`((?:${d})(?:/(?:${d}))*)`:`(${d})`,p=t[r+1],m=t[r+2];o||u||n||!m||m.type!==1||m.regexp||p.type!==0||(f=`([^/](?:(?!${p.value.replace(lc,`\\$&`)})[^/])*)`),r||(f=l&&t.length<2?`(?:/${f})`:`/`+f),l&&(f+=`?`),i+=f,c+=20,l&&(c+=-8),n&&(c+=-20),d===`.*`&&(c+=-50)}e.push(c)}r.push(e)}if(n.strict&&n.end){let e=r.length-1;r[e][r[e].length-1]+=.7000000000000001}n.strict||(i+=`/?`),n.end?i+=`$`:n.strict&&!i.endsWith(`/`)&&(i+=`(?:/|$)`);let s=new RegExp(i,n.sensitive?``:`i`);function c(e){let t=e.match(s),n={};if(!t)return null;for(let e=1;e<t.length;e++){let r=t[e]||``,i=a[e-1];n[i.name]=r&&i.repeatable?r.split(`/`):r}return n}function l(t){let n=``,r=!1;for(let i of e){r&&n.endsWith(`/`)||(n+=`/`),r=!1;for(let e of i)if(e.type===0)n+=e.value;else if(e.type===1){let{value:a,repeatable:o,optional:s}=e,c=a in t?t[a]:``;if(Q(c)&&!o)throw Error(`Provided param "${a}" is an array but it is not repeatable (* or + modifiers)`);let l=Q(c)?c.join(`/`):c;if(!l){if(s)i.length<2&&(n.endsWith(`/`)?n=n.slice(0,-1):r=!0);else throw Error(`Missing required param "${a}"`)}n+=l}}return n||`/`}return{re:s,score:r,keys:a,parse:c,stringify:l}}function dc(e,t){let n=0;for(;n<e.length&&n<t.length;){let r=t[n]-e[n];if(r)return r;n++}return e.length<t.length?e.length===1&&e[0]===80?-1:1:e.length>t.length?t.length===1&&t[0]===80?1:-1:0}function fc(e,t){let n=0,r=e.score,i=t.score;for(;n<r.length&&n<i.length;){let e=dc(r[n],i[n]);if(e)return e;n++}if(Math.abs(i.length-r.length)===1){if(pc(r))return 1;if(pc(i))return-1}return i.length-r.length}function pc(e){let t=e[e.length-1];return e.length>0&&t[t.length-1]<0}var mc={strict:!1,end:!0,sensitive:!1};function hc(e,t,n){let r=Z(uc(oc(e.path),n),{record:e,parent:t,children:[],alias:[]});return t&&!r.record.aliasOf==!t.record.aliasOf&&t.children.push(r),r}function gc(e,t){let n=[],r=new Map;t=Eo(mc,t);function i(e){return r.get(e)}function a(e,n,r){let i=!r,s=vc(e);s.aliasOf=r&&r.record;let l=Eo(t,e),u=[s];if(`alias`in e){let t=typeof e.alias==`string`?[e.alias]:e.alias;for(let e of t)u.push(vc(Z({},s,{components:r?r.record.components:s.components,path:e,aliasOf:r?r.record:s})))}let d,f;for(let t of u){let{path:u}=t;if(n&&!xo(u)){let e=n.record.path,r=e[e.length-1]===`/`?``:`/`;t.path=n.record.path+(u&&r+u)}if(d=hc(t,n,l),r?r.alias.push(d):(f||=d,f!==d&&f.alias.push(d),i&&e.name&&!bc(d)&&o(e.name)),Tc(d)&&c(d),s.children){let e=s.children;for(let t=0;t<e.length;t++)a(e[t],d,r&&r.children[t])}r||=d}return f?()=>{o(f)}:To}function o(e){if(vs(e)){let t=r.get(e);t&&(r.delete(e),n.splice(n.indexOf(t),1),t.children.forEach(o),t.alias.forEach(o))}else{let t=n.indexOf(e);t>-1&&(n.splice(t,1),e.record.name&&r.delete(e.record.name)),e.children.forEach(o),e.alias.forEach(o)}}function s(){return n}function c(e){let t=Cc(e,n);n.splice(t,0,e),e.record.name&&!bc(e)&&r.set(e.record.name,e)}function l(e,t){let i,a={},o,s;if(`name`in e&&e.name){if(i=r.get(e.name),!i)throw Oo(1,{location:e});s=i.record.name;let n=_c(t.params,i.keys.filter(e=>!e.optional).concat(i.parent?i.parent.keys.filter(e=>e.optional):[]).map(e=>e.name));a=Z({},n,e.params&&_c(e.params,i.keys.map(e=>e.name))),Sc(i,a,n),o=i.stringify(a)}else if(e.path!=null)o=e.path,i=n.find(e=>e.re.test(o)),i&&(a=i.parse(o),s=i.record.name,i.keys.forEach(e=>{e.optional&&!a[e.name]&&delete a[e.name]}));else{if(i=t.name?r.get(t.name):n.find(e=>e.re.test(t.path)),!i)throw Oo(1,{location:e,currentLocation:t});s=i.record.name,a=Z({},t.params,e.params),Sc(i,a,t.params),o=i.stringify(a)}let c=[],l=i;for(;l;)c.unshift(l.record),l=l.parent;return{name:s,path:o,params:a,matched:c,meta:xc(c)}}e.forEach(e=>a(e));function u(){n.length=0,r.clear()}return{addRoute:a,resolve:l,removeRoute:o,clearRoutes:u,getRoutes:s,getRecordMatcher:i}}function _c(e,t){let n={};for(let r of t)r in e&&(n[r]=e[r]);return n}function vc(e){let t={path:e.path,redirect:e.redirect,name:e.name,meta:e.meta||{},aliasOf:e.aliasOf,beforeEnter:e.beforeEnter,props:yc(e),children:e.children||[],instances:{},leaveGuards:new Set,updateGuards:new Set,enterCallbacks:{},components:`components`in e?e.components||null:e.component&&{default:e.component}};return Object.defineProperty(t,"mods",{value:{}}),t}function yc(e){let t={},n=e.props||!1;if(`component`in e)t.default=n;else for(let r in e.components)t[r]=typeof n==`object`?n[r]:n;return t}function bc(e){for(;e;){if(e.record.aliasOf)return!0;e=e.parent}return!1}function xc(e){return e.reduce((e,t)=>Z(e,t.meta),{})}function Sc(e,t,n){for(let r in t)if(t[r]==null){let i=e.keys.find(e=>e.name===r);i&&!i.optional&&r in n?t[r]=n[r]:delete t[r]}}function Cc(e,t){let n=0,r=t.length;for(;n!==r;){let i=n+r>>1;fc(e,t[i])<0?r=i:n=i+1}let i=wc(e);return i&&(r=t.lastIndexOf(i,r-1)),r}function wc(e){let t=e;for(;t=t.parent;)if(Tc(t)&&fc(e,t)===0)return t}function Tc({record:e}){return!!(e.name||e.components&&Object.keys(e.components).length||e.redirect)}function Ec(e){let t=e.matcher||gc(e.routes,e),n=e.parseQuery||Bs,r=e.stringifyQuery||Vs,i=e.history,a=Us(),o=Us(),s=Us(),c=Gt($),l=Gt(0),u=$;Io&&e.scrollBehavior&&`scrollRestoration`in history&&(history.scrollRestoration=`manual`);let d=wo.bind(null,e=>``+e),f=wo.bind(null,e=>e==null?e:rs(e)),p=wo.bind(null,is);function m(e,n){let r,i;vs(e)?(r=t.getRecordMatcher(e),i=n):i=e;let a=t.addRoute(i,r);return l.value++,()=>{a(),l.value++}}function h(e){let n=t.getRecordMatcher(e);n&&(t.removeRoute(n),l.value++)}function g(){t.clearRoutes(),l.value++}function _(){return t.getRoutes().map(e=>e.record)}function v(e){return!!t.getRecordMatcher(e)}function y(e,a){if(l.value,typeof e==`string`){a||=e.startsWith(`/`)?$:c.value;let r=ss(n,e,a.path),o=t.resolve({path:r.path},a),s=i.createHref(r.fullPath);return Z(r,o,{params:p(o.params),redirectedFrom:void 0,href:s})}a=Z({},a||(e.path!=null&&e.path.startsWith(`/`)&&!(`name`in e&&e.name)?$:c.value));let o;e.path==null?(o=Z({},e,{params:f(e.params)}),a.params=f(a.params)):o=Z({},e,{path:ss(n,e.path,a.path).path});let s=t.resolve(o,a),u=e.hash||``;s.params=d(p(s.params));let m=cs(r,Z({},e,{hash:$o(u),path:s.path})),h=i.createHref(m);return Z({fullPath:m,hash:u,query:r===Vs?Hs(e.query):e.query||{}},s,{redirectedFrom:void 0,href:h})}function b(e){return typeof e==`string`?ss(n,e,c.value.path):Z({},e)}function x(e,t){if(u!==e)return Oo(8,{from:t,to:e})}function S(e){return T(e)}function C(e){return S(Z(b(e),{replace:!0}))}function w(e,t){let n=e.matched[e.matched.length-1];if(n&&n.redirect){let{redirect:r}=n,i=typeof r==`function`?r(e,t):r;return typeof i==`string`&&(i=i.includes(`?`)||i.includes(`#`)?i=b(i):{path:i},i.params={}),Z({query:e.query,hash:e.hash,params:i.path==null?e.params:{}},i)}}function T(e,t){let n=u=y(e),i=c.value,a=e.state,o=e.force,s=e.replace===!0,l=w(n,i);if(l)return T(Z(b(l),{state:typeof l==`object`?Z({},a,l.state):a,force:o,replace:s}),t||n);let d=n;d.redirectedFrom=t;let f;return!o&&us(r,i,n)&&(f=Oo(16,{to:d,from:i}),le(i,i)),(f?Promise.resolve(f):ne(d,i)).catch(e=>ko(e)?ko(e,2)?e:ce(e):oe(e,d,i)).then(e=>{if(e){if(ko(e,2))return T(Z({replace:s},b(e.to),{state:typeof e.to==`object`?Z({},a,e.to.state):a,force:o}),t||d)}else e=re(d,i,!0,s,a);return E(d,i,e),e})}function ee(e,t){let n=x(e,t);return n?Promise.reject(n):Promise.resolve()}function te(e){let t=fe.values().next().value;return t&&typeof t.runWithContext==`function`?t.runWithContext(e):e()}function ne(e,t){let n,[r,i,s]=qs(e,t);n=Ks(r.reverse(),`beforeRouteLeave`,e,t);for(let i of r)i.leaveGuards.forEach(r=>{n.push(Ws(r,e,t))});let c=ee.bind(null,e,t);return n.push(c),A(n).then(()=>{n=[];for(let r of a.list())n.push(Ws(r,e,t));return n.push(c),A(n)}).then(()=>{n=Ks(i,`beforeRouteUpdate`,e,t);for(let r of i)r.updateGuards.forEach(r=>{n.push(Ws(r,e,t))});return n.push(c),A(n)}).then(()=>{n=[];for(let r of s)if(r.beforeEnter){if(Q(r.beforeEnter))for(let i of r.beforeEnter)n.push(Ws(i,e,t));else n.push(Ws(r.beforeEnter,e,t))}return n.push(c),A(n)}).then(()=>(e.matched.forEach(e=>e.enterCallbacks={}),n=Ks(s,`beforeRouteEnter`,e,t,te),n.push(c),A(n))).then(()=>{n=[];for(let r of o.list())n.push(Ws(r,e,t));return n.push(c),A(n)}).catch(e=>ko(e,8)?e:Promise.reject(e))}function E(e,t,n){s.list().forEach(r=>te(()=>r(e,t,n)))}function re(e,t,n,r,a){let o=x(e,t);if(o)return o;let s=t===$,l=Io&&(s||!n)&&Rs(e.fullPath);n&&(r||s?i.replace(e.fullPath,a):i.push(e.fullPath,a)),c.value=e,le(e,t,l),ce()}let D;function ie(){D||=i.listen((e,t,n)=>{if(!pe.listening)return;let r=y(e),a=w(r,pe.currentRoute.value);if(a){T(Z(a,{replace:!0,force:!0}),r).catch(To);return}u=r;let o=c.value;Io&&n.delta&&Ls(o.fullPath,n.delta),ne(r,o).catch(e=>ko(e,12)?e:ko(e,2)?(T(Z(b(e.to),{force:!0}),r).then(e=>{ko(e,20)&&!n.delta&&n.type===`pop`&&i.go(-1,!1)}).catch(To),Promise.reject()):(n.delta&&i.go(-n.delta,!1),oe(e,r,o))).then(e=>{e||=re(r,o,!1),e&&(n.delta&&!ko(e,8)?i.go(-n.delta,!1):n.type===`pop`&&ko(e,20)&&i.go(-1,!1)),E(r,o,e)}).catch(To)})}let ae=Us(),O=Us(),k;function oe(e,t,n){ce(e);let r=O.list();return r.length?r.forEach(r=>r(e,t,n)):console.error(e),Promise.reject(e)}function se(){return k&&c.value!==$?Promise.resolve():new Promise((e,t)=>{ae.add([e,t])})}function ce(e){return k||(k=!e,ie(),ae.list().forEach(([t,n])=>e?n(e):t()),ae.reset()),e}function le(t,n,r){let{scrollBehavior:i}=e;return!Io||!i?Promise.resolve():mn().then(()=>i(t,n,r||null)).then(e=>t===c.value&&e&&js(e)).catch(e=>t===c.value&&oe(e,t,n))}let ue=e=>i.go(e),de,fe=new Set,pe={currentRoute:c,listening:!0,addRoute:m,removeRoute:h,clearRoutes:g,hasRoute:v,getRoutes:_,resolve:y,options:e,push:S,replace:C,go:ue,back:()=>ue(-1),forward:()=>ue(1),beforeEach:a.add,beforeResolve:o.add,afterEach:s.add,onError:O.add,isReady:se,install(e){e.vapor||(e.component(`RouterLink`,xs),e.component(`RouterView`,Qs)),e.config.globalProperties.$router=pe,Object.defineProperty(e.config.globalProperties,"$route",{enumerable:!0,get:()=>Jt(c)}),Io&&!de&&c.value===$&&(de=!0,S(i.location).catch(e=>{})),e.provide(Mo,pe),e.provide(No,gs(c)),e.provide(Po,c);let t=e.unmount;fe.add(e),e.unmount=function(){fe.delete(e),fe.size<1&&(u=$,D&&D(),D=null,c.value=$,de=!1,k=!1),t()}}};function A(e){return e.reduce((e,t)=>e.then(()=>te(t)),Promise.resolve())}return pe}var Dc={class:`login-page`},Oc={class:`login-form-panel`},kc={class:`login-card`},Ac={class:`login-register-row`},jc=Wn({__name:`LoginView`,setup(e){return(e,t)=>{let n=hr(`RouterLink`);return Ii(),Vi(`main`,Dc,[t[5]||=Xi(`<section class="login-brand-panel" aria-label="票夹产品介绍"><div class="login-brand"><span class="login-brand-logo" aria-hidden="true">票</span><div class="login-brand-name">票夹<small>INVOICE BOX</small></div></div><div class="login-brand-content"><div class="login-eyebrow">YOUR INVOICE WORKSPACE</div><h1>每一张发票，<br><span>都有使用的价值。</span></h1><p>发票共享平台，把报销一步步理清。<br>登录后继续管理你的电子发票。</p></div><div class="login-receipt" aria-hidden="true"><div class="login-receipt-head"><b>票夹</b><span>电子发票</span></div><small>价税合计</small><strong>¥ 295.00</strong><span class="login-receipt-status">✓ 已兑换发票</span></div><div class="login-brand-footer">简洁美观的发票共享平台</div></section>`,1),K(`section`,Oc,[K(`div`,kc,[t[2]||=K(`h2`,null,`欢迎回来`,-1),t[3]||=K(`p`,{class:`login-intro`},`登录你的账户，继续整理发票与共享记录。`,-1),t[4]||=K(`form`,{action:`/login`,method:`post`},[K(`div`,{class:`login-form-group`},[K(`label`,{for:`username`},`用户名`),K(`div`,{class:`login-input-wrap`},[K(`svg`,{class:`login-input-icon`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,"stroke-width":`1.8`,"aria-hidden":`true`},[K(`circle`,{cx:`12`,cy:`8`,r:`4`}),K(`path`,{d:`M4 21c0-4 3.6-7 8-7s8 3 8 7`})]),K(`input`,{id:`username`,type:`text`,name:`username`,placeholder:`请输入用户名`,autocomplete:`username`,required:``})])]),K(`div`,{class:`login-form-group`},[K(`label`,{for:`password`},`密码`),K(`div`,{class:`login-input-wrap`},[K(`svg`,{class:`login-input-icon`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,"stroke-width":`1.8`,"aria-hidden":`true`},[K(`rect`,{x:`4`,y:`10`,width:`16`,height:`11`,rx:`2`}),K(`path`,{d:`M8 10V7a4 4 0 0 1 8 0v3M12 14v3`})]),K(`input`,{id:`password`,type:`password`,name:`password`,placeholder:`请输入密码`,autocomplete:`current-password`,required:``})])]),K(`input`,{class:`login-submit`,type:`submit`,value:`登录`})],-1),K(`div`,Ac,[t[1]||=J(`还没有账户？`,-1),q(n,{to:`/register`},{default:Dn(()=>[...t[0]||=[J(`立即注册`,-1)]]),_:1})])])])])}}}),Mc={class:`register-page`},Nc={class:`form-panel`},Pc={class:`register-card`},Fc={class:`login-row`},Ic=Wn({__name:`RegisterView`,setup(e){return(e,t)=>{let n=hr(`RouterLink`);return Ii(),Vi(`main`,Mc,[t[5]||=Xi(`<section class="brand-panel" aria-label="票夹发票共享平台介绍"><div class="brand"><span class="brand-logo" aria-hidden="true">票</span><div class="brand-name">票夹<small>INVOICE BOX</small></div></div><div class="brand-content"><div class="eyebrow">START YOUR INVOICE SHARING SPACE</div><h1>让每一张发票，<br><span>共享得更简单。</span></h1><p>创建你的发票共享账户。<br>与项目成员共享发票，协作整理与归档。</p></div><div class="receipt" aria-hidden="true"><div class="receipt-head"><b>票夹</b><span>电子发票</span></div><small>项目共享</small><strong>协作清晰</strong><span class="receipt-status">✓ 随时共享发票</span></div><div class="brand-footer">清晰可靠的发票共享协作平台</div></section>`,1),K(`section`,Nc,[K(`div`,Pc,[t[2]||=K(`h2`,null,`创建账户`,-1),t[3]||=K(`p`,{class:`register-intro`},`填写以下信息，加入发票共享平台。`,-1),t[4]||=K(`form`,{action:`/register`,method:`post`},[K(`div`,{class:`form-group`},[K(`label`,{for:`username`},`用户名`),K(`div`,{class:`input-wrap`},[K(`svg`,{class:`input-icon`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,"stroke-width":`1.8`,"aria-hidden":`true`},[K(`circle`,{cx:`12`,cy:`8`,r:`4`}),K(`path`,{d:`M4 21c0-4 3.6-7 8-7s8 3 8 7`})]),K(`input`,{id:`username`,type:`text`,name:`username`,placeholder:`请设置用户名`,autocomplete:`username`,required:``})])]),K(`div`,{class:`form-group`},[K(`label`,{for:`password`},`密码`),K(`div`,{class:`input-wrap`},[K(`svg`,{class:`input-icon`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,"stroke-width":`1.8`,"aria-hidden":`true`},[K(`rect`,{x:`4`,y:`10`,width:`16`,height:`11`,rx:`2`}),K(`path`,{d:`M8 10V7a4 4 0 0 1 8 0v3M12 14v3`})]),K(`input`,{id:`password`,type:`password`,name:`password`,placeholder:`请设置密码`,autocomplete:`new-password`,required:``})])]),K(`div`,{class:`form-group`},[K(`label`,{for:`password2`},`确认密码`),K(`div`,{class:`input-wrap`},[K(`svg`,{class:`input-icon`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,"stroke-width":`1.8`,"aria-hidden":`true`},[K(`rect`,{x:`4`,y:`10`,width:`16`,height:`11`,rx:`2`}),K(`path`,{d:`M8 10V7a4 4 0 0 1 8 0v3M12 14v3`})]),K(`input`,{id:`password2`,type:`password`,name:`password2`,placeholder:`请再次输入密码`,autocomplete:`new-password`,required:``})])]),K(`input`,{type:`submit`,value:`注册`})],-1),K(`div`,Fc,[t[1]||=J(`已经有账户？`,-1),q(n,{to:`/`},{default:Dn(()=>[...t[0]||=[J(`返回登录`,-1)]]),_:1})])])])])}}}),Lc=`const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)];
const iconPaths = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  upload:
    '<path d="M12 16V4m0 0L7 9m5-5 5 5"/><path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  camera:
    '<path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  sort: '<path d="M8 4v16m0 0-3-3m3 3 3-3M16 20V4m0 0-3 3m3-3 3 3"/>',
  filter: '<path d="M4 5h16l-6.5 7.5V19l-5-2v-4.5L4 5Z"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
  folder: '<path d="M3 6h6l2 2h10v11H3z"/>',
  invoices: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v5h5M9 12h7M9 16h7"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>',
  shield:
    '<path d="M12 3 20 6v5c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z"/><path d="m9 12 2 2 4-5"/>',
  receipt:
    '<path d="M5 3h14v18l-3-2-4 2-4-2-3 2z"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/>',
  history:
    '<path d="M3 12a9 9 0 1 0 2.6-6.4L3 8"/><path d="M3 3v5h5m4-1v5l3 2"/>',
  toolbox:
    '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V4h8v3M3 12h18m-11 0v2h4v-2"/>',
  link: '<path d="M9 15 7 17a4 4 0 0 1-6-6l4-4a4 4 0 0 1 6 0m4 2 2-2a4 4 0 0 1 6 6l-4 4a4 4 0 0 1-6 0m-5-5h10"/>',
  report: '<path d="M4 4h16v16H4zM8 8h8M8 12h8M8 16h4"/>',
};
function svgIcon(name) {
  return \`<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">\${iconPaths[name] || iconPaths.invoices}</svg>\`;
}
const seed = [
  {
    id: "demo-1",
    date: "2026-05-05",
    amount: 295,
    seller: "郑立萍（个人）",
    buyer: "广州粤色满园餐饮管理有限公司",
    goods: "餐饮服务*餐费",
    category: "餐饮费",
    name: "发票案例1.jpg",
    status: "unlinked",
    color: "#f6eee8",
  },
  {
    id: "demo-2",
    date: "2026-04-22",
    amount: 128.5,
    seller: "广州云帆科技有限公司",
    buyer: "林晓",
    goods: "信息技术服务*软件服务费",
    category: "办公用品",
    name: "电子发票_0422.png",
    status: "unlinked",
    color: "#eef1eb",
  },
];
const readArray = (key, fallback) => {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return Array.isArray(value)
      ? value.filter(
          (item) => item && typeof item === "object" && !Array.isArray(item),
        )
      : fallback;
  } catch {
    return fallback;
  }
};
const createId = () =>
  globalThis.crypto?.randomUUID?.() ||
  \`local-\${Date.now()}-\${Math.random().toString(36).slice(2)}\`;
let invoices = readArray("wangye-invoices", seed).map((x) =>
    x.folder === "default" ? { ...x, folder: "" } : x,
  ),
  trash = readArray("wangye-trash", []),
  importHistory = readArray("wangye-history", []),
  folders = readArray("wangye-folders", []),
  claims = readArray("wangye-claims", [])
    .filter((c) => Array.isArray(c.items))
    .map((c) => ({
      ...c,
      items: c.items.filter(
        (item) => item && typeof item === "object" && !Array.isArray(item),
      ),
    })),
  sortAsc = false,
  selected = new Set(),
  uploadFiles = [],
  currentReview = null,
  currentPage = 1;
function persist() {
  try {
    localStorage.setItem("wangye-invoices", JSON.stringify(invoices));
    localStorage.setItem("wangye-trash", JSON.stringify(trash));
    localStorage.setItem("wangye-history", JSON.stringify(importHistory));
    localStorage.setItem("wangye-folders", JSON.stringify(folders));
    localStorage.setItem("wangye-claims", JSON.stringify(claims));
    return true;
  } catch {
    toast("浏览器未允许本地保存；本次更改离开页面后可能丢失");
    return false;
  }
}
function toast(msg) {
  let el = $("#toast");
  el.textContent = msg;
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 2500);
}
function esc(s = "") {
  return String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
}
function dateOK(d, mode) {
  if (mode === "all") return true;
  if (!d) return mode === "older";
  let delta = (Date.now() - new Date(d).getTime()) / 86400000;
  return mode === "recent" ? delta <= 183 : delta > 183;
}
let lastModalFocus = null;
function openModal(html) {
  lastModalFocus = document.activeElement;
  $("#modalContent").innerHTML = html;
  $("#modalBackdrop").classList.add("open");
  requestAnimationFrame(() => $("#modalClose")?.focus());
}
function closeModal() {
  $("#modalBackdrop").classList.remove(
    "open",
    "folder-modal",
    "folder-compact",
  );
  $("#fileInput").value = "";
  uploadFiles = [];
  if (currentReview?.url) URL.revokeObjectURL(currentReview.url);
  currentReview = null;
  lastModalFocus?.focus?.();
}
function uploadModal() {
  openModal(
    \`<h2>上传发票文件</h2><div class="upload-hint">支持 JPG、PNG、WEBP、BMP 图片；单个文件不超过 12 MB。图片会发送到 Flask 进行 OCR。</div><div class="dropzone" id="dropzone"><b>＋</b>点击选择图片，或将图片拖放到此处<br><small>可一次选择多张发票图片</small></div><div class="file-list" id="fileList"></div><div class="modal-actions"><button class="secondary" id="cancelUpload">取消</button><button class="primary orange-btn" id="startReview">开始 OCR 识别</button></div>\`,
  );
  $("#dropzone").onclick = () => $("#fileInput").click();
  $("#fileInput").onchange = (e) => setFiles([...e.target.files]);
  $("#cancelUpload").onclick = closeModal;
  $("#startReview").onclick = beginReview;
  $("#dropzone").ondragover = (e) => e.preventDefault();
  $("#dropzone").ondrop = (e) => {
    e.preventDefault();
    setFiles([...e.dataTransfer.files]);
  };
}
function setFiles(files) {
  const maxBytes = 12 * 1024 * 1024,
    allowed = /\\.(jpe?g|png|webp|bmp)$/i;
  const accepted = [],
    errors = [];
  files.forEach((f) => {
    if (f.size > maxBytes) errors.push(\`\${f.name} 超过 12 MB\`);
    else if (!allowed.test(f.name)) errors.push(\`\${f.name} 格式不支持\`);
    else accepted.push(f);
  });
  uploadFiles = accepted;
  $("#fileList").innerHTML =
    (accepted
      .map(
        (f) =>
          \`<div class=\\"file-item\\"><span>\${esc(f.name)}</span><span>\${(f.size / 1024 / 1024).toFixed(2)} MB</span></div>\`,
      )
      .join("") || "尚未选择有效文件") +
    (errors.length
      ? \`<p class=\\"field-error\\" role=\\"alert\\">\${errors.map(esc).join("；")}</p>\`
      : "");
}
function beginReview() {
  if (!uploadFiles.length) {
    toast("请先选择发票文件");
    return;
  }
  let files = [...uploadFiles];
  processFile(0, files);
}
async function processFile(i, files) {
  if (i >= files.length) {
    importHistory.push({
      date: new Date().toLocaleString("zh-CN"),
      count: files.length,
      files: files.map((f) => f.name),
    });
    persist();
    render();
    toast(\`已完成 \${files.length} 个文件的演示识别\`);
    return;
  }
  if (currentReview?.url) URL.revokeObjectURL(currentReview.url);
  let f = files[i],
    url =
      f.type.startsWith("image/") && URL.createObjectURL
        ? URL.createObjectURL(f)
        : "";
  currentReview = { file: f, url };
  let recognition = null;
  let recognitionError = "";
  try {
    if (!window.invoiceApi) throw new Error("OCR 接口尚未初始化，请刷新页面重试");
    recognition = await window.invoiceApi.recognize(f);
  } catch (error) {
    recognitionError = error instanceof Error ? error.message : "OCR 识别失败";
  }
  const recognizedFields = recognition?.fields || {};
  const categories = ["餐饮费", "差旅费", "办公用品", "交通费", "其他"];
  const selectedCategory = categories.includes(recognizedFields.category)
    ? recognizedFields.category
    : "其他";
  const categoryOptions = categories
    .map(
      (category) =>
        \`<option \${category === selectedCategory ? "selected" : ""}>\${esc(category)}</option>\`,
    )
    .join("");
  const rawText = recognition?.raw_text
    ? esc(recognition.raw_text)
    : esc(recognitionError || "没有识别到文字；可以手动填写发票信息。");
  openModal(
    \`<h2>核对发票信息 <small style="color:#9aa1a4;font-size:13px">\${i + 1}/\${files.length}</small></h2><div class="steps"><span class="step">1 上传文件</span><span class="step current">2 OCR 识别与校对</span><span class="step">3 保存到发票夹</span></div>\${recognition ? \`<p class="upload-hint">OCR 已识别 \${recognition.line_count} 行文字，平均置信度 \${(recognition.average_confidence * 100).toFixed(0)}%。请核对后保存。</p>\` : \`<p class="field-error" role="status">\${esc(recognitionError)}。你仍可手动填写字段。</p>\`}<div class="review-layout"><div class="preview">\${url ? \`<img src="\${url}" alt="发票预览">\` : '<div class="preview-placeholder">▧<br><small>图片预览暂不可用</small></div>'}</div><form class="review-form" id="reviewForm"><label>开票日期<input name="date" type="date" value="\${esc(recognizedFields.invoice_date || "")}" required></label><label>发票金额（元）<input name="amount" type="number" step="0.01" value="\${esc(recognizedFields.amount || "")}" min="0.01" max="999999999.99" required></label><label>销售方<input name="seller" value="\${esc(recognizedFields.seller || "")}" maxlength="120" required></label><label>购买方<input name="buyer" value="\${esc(recognizedFields.buyer || "")}" maxlength="120"></label><label>货物/服务<input name="goods" value="\${esc(recognizedFields.goods || "")}" maxlength="160"></label><label>分类<select name="category">\${categoryOptions}</select></label></form></div><details style="margin-top:14px;color:#929ba0"><summary>查看 OCR 原始识别文字</summary><pre style="white-space:pre-wrap;max-height:220px;overflow:auto">\${rawText}</pre></details><div class="modal-actions"><button class="secondary" id="cancelReview">取消</button><button class="primary orange-btn" id="saveReview">确认保存到个人发票夹</button></div>\`,
  );
  $("#cancelReview").onclick = closeModal;
  $("#saveReview").onclick = async () => {
    let form = new FormData($("#reviewForm")),
      amount = Number(form.get("amount")),
      seller = String(form.get("seller") || "").trim();
    if (
      !form.get("date") ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      amount > 999999999.99 ||
      !seller
    ) {
      toast("请检查开票日期、金额和销售方信息");
      return;
    }
    let savedInvoice;
    try {
      if (!window.invoiceApi) throw new Error("发票保存接口尚未初始化，请刷新页面重试");
      const response = await window.invoiceApi.save(f, {
        invoice_date: String(form.get("date") || ""),
        amount: String(form.get("amount") || ""),
        seller,
        buyer: String(form.get("buyer") || "").trim(),
        goods: String(form.get("goods") || "").trim(),
        category: String(form.get("category") || "其他"),
      });
      savedInvoice = response.invoice;
    } catch (error) {
      toast(error instanceof Error ? error.message : "发票保存失败，请稍后重试");
      return;
    }
    let n = {
      ...savedInvoice,
      status: "unlinked",
      color: "#f4f1ec",
    };
    invoices.unshift(n);
    if (i + 1 < files.length) processFile(i + 1, files);
    else {
      importHistory.push({
        date: new Date().toLocaleString("zh-CN"),
        count: files.length,
        files: files.map((v) => v.name),
      });
      persist();
      closeModal();
      render();
      toast("发票已保存到你的个人发票夹");
    }
  };
}
function showPage(id = "all_invoice") {
  let pageId = !id || id === "workspace" ? "all_invoice" : id;
  const pageView = pageId === "all_invoice" ? null : document.getElementById(pageId);
  if (pageId !== "all_invoice" && !pageView?.classList.contains("page-view")) {
    pageId = "all_invoice";
  }

  $(".workspace").style.display = pageId === "all_invoice" ? "block" : "none";
  $$(".page-view").forEach((page) =>
    page.classList.toggle("visible", page.id === pageId),
  );
  return pageId;
}

function navigateToPage(id = "all_invoice") {
  const pageId = !id || id === "workspace" ? "all_invoice" : id;
  if (location.hash === \`#\${pageId}\`) {
    showPage(pageId);
    if (pageId === "projectShare") {
      document.dispatchEvent(new Event("shared-invoices:open"));
    }
    return;
  }
  // Setting the hash creates a browser-history entry and lets direct links work.
  location.hash = pageId;
}

function syncPageFromHash() {
  let pageId = location.hash.slice(1);
  if (!pageId || pageId === "workspace") pageId = "all_invoice";
  if (
    pageId !== "all_invoice" &&
    !document.getElementById(pageId)?.classList.contains("page-view")
  ) {
    pageId = "all_invoice";
  }
  if (location.hash !== \`#\${pageId}\`) {
    window.history.replaceState(null, "", \`#\${pageId}\`);
  }

  showPage(pageId);
  if (pageId === "projectShare") {
    document.dispatchEvent(new Event("shared-invoices:open"));
  }
}
function csvCell(value) {
  let text = String(value ?? "");
  if (/^[\\s\\u0000-\\u001f]*[=+\\-@]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}
function downloadText(name, text, type = "text/csv;charset=utf-8") {
  let a = document.createElement("a"),
    url = URL.createObjectURL(new Blob(["\\ufeff" + text], { type }));
  a.href = url;
  a.download = String(name).replace(/[\\\\/:*?"<>|]/g, "_");
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function archiveSelected() {
  let ids = [...selected].filter((id) =>
    invoices.some((x) => x.id === id && x.status !== "linked"),
  );
  if (!ids.length) {
    toast(
      "\\u8bf7\\u5148\\u9009\\u62e9\\u672a\\u5173\\u8054\\u62a5\\u9500\\u5355\\u7684\\u53d1\\u7968",
    );
    return;
  }
  if (!folders.length) {
    toast("\\u8bf7\\u5148\\u521b\\u5efa\\u6587\\u4ef6\\u5939");
    return;
  }
  let options = folders
    .map((f) => \`<option value="\${esc(f.id)}">\${esc(f.name)}</option>\`)
    .join("");
  openModal(
    \`<h2>\\u5f52\\u6863\\u5230\\u6587\\u4ef6\\u5939</h2><p>\\u6240\\u9009 \${ids.length} \\u5f20\\u53d1\\u7968\\u4f1a\\u79fb\\u52a8\\u5230\\u76ee\\u6807\\u6587\\u4ef6\\u5939\\u3002</p><label>\\u76ee\\u6807\\u6587\\u4ef6\\u5939 <select id="archiveTarget"><option value="">\\u9009\\u62e9\\u6587\\u4ef6\\u5939</option>\${options}</select></label><div class="modal-actions"><button class="secondary" id="modalCancel">\\u53d6\\u6d88</button><button class="primary" id="archiveApply">\\u786e\\u8ba4\\u5f52\\u6863</button></div>\`,
  );
  $("#modalCancel").onclick = closeModal;
  $("#archiveApply").onclick = () => {
    let target = $("#archiveTarget").value;
    if (!target) return;
    invoices.forEach((x) => {
      if (ids.includes(x.id)) x.folder = target;
    });
    activeFolder = target;
    persist();
    render();
    closeModal();
    toast(
      \`\\u5df2\\u5c06 \${ids.length} \\u5f20\\u53d1\\u7968\\u5f52\\u6863\\u5230\${folders.find((f) => f.id === target)?.name}\`,
    );
  };
}
function renameDialog() {
  let ids = selected.size
    ? [...selected]
    : invoices.filter((x) => x.status !== "linked").map((x) => x.id);
  if (!ids.length) {
    toast("没有可重命名的发票");
    return;
  }
  openModal(
    \`<h2>重命名下载发票原文件</h2><p>设置文件名字段与顺序，原记录名称也会同步更新。</p><label><input type="radio" name="renameMode" value="default" checked> 默认格式：开票日期-税后金额-销售方</label><label><input type="radio" name="renameMode" value="custom"> 自定义字段顺序</label><div class="export-fields">\${[
      ["date", "开票日期"],
      ["amount", "税后金额"],
      ["seller", "销售方名称"],
      ["buyer", "购买方名称"],
      ["category", "分类"],
    ]
      .map(
        ([v, l]) =>
          \`<label class="export-field"><input type="checkbox" value="\${v}" \${["date", "amount", "seller"].includes(v) ? "checked" : ""}>\${l}</label>\`,
      )
      .join(
        "",
      )}</div><p id="renamePreview"></p><div class="modal-actions"><button class="secondary" id="modalCancel">取消</button><button class="primary" id="renameNow">应用并下载清单</button></div>\`,
  );
  let update = () => {
    let fs = $$(".export-field input:checked").map((i) => i.value);
    $("#renamePreview").textContent =
      "预览：" +
      ids
        .slice(0, 2)
        .map((id) => {
          let x = invoices.find((v) => v.id === id);
          return (
            fs
              .map((f) =>
                f === "amount"
                  ? Number(x[f] || 0).toFixed(2)
                  : x[f] || "待补充",
              )
              .join("_") + (x.name.match(/\\.[^.]+$/) || [".jpg"])[0]
          );
        })
        .join(";");
  };
  $$('input[name="renameMode"]').forEach((r) => (r.onchange = update));
  $$(".export-field input").forEach((c) => (c.onchange = update));
  update();
  $("#modalCancel").onclick = closeModal;
  $("#renameNow").onclick = () => {
    let fs = $$(".export-field input:checked").map((i) => i.value);
    if (!fs.length) {
      toast("请选择至少一个命名字段");
      return;
    }
    let rows = [["原文件名", "新文件名"]];
    ids.forEach((id) => {
      let x = invoices.find((v) => v.id === id);
      let base = fs
        .map((f) =>
          f === "amount" ? Number(x[f] || 0).toFixed(2) : x[f] || "待补充",
        )
        .join("_");
      let ext = (x.name.match(/\\.[^.]+$/) || [".jpg"])[0];
      rows.push([x.name, base + ext]);
      x.name = base + ext;
    });
    persist();
    render();
    downloadText("发票重命名清单.csv", rows.map((r) => r.join(",")).join("\\n"));
    closeModal();
    toast(\`已更新 \${ids.length} 张发票的名称并下载清单\`);
  };
}
let activeFolder = "";
function renderTrash() {
  $("#trashList").innerHTML = trash.length
    ? trash
        .map(
          (x) =>
            \`<div class="trash-row"><span>\${esc(x.name)}　¥\${Number(x.amount).toFixed(2)}</span><span><button data-restore="\${esc(x.id)}">恢复</button><button data-purge="\${esc(x.id)}">永久删除</button></span></div>\`,
        )
        .join("")
    : '<div class="placeholder-card">回收站为空</div>';
  $$("[data-restore]").forEach(
    (b) =>
      (b.onclick = () => {
        let i = trash.findIndex((x) => x.id === b.dataset.restore);
        invoices.push(trash.splice(i, 1)[0]);
        persist();
        renderTrash();
        render();
        toast("发票已恢复");
      }),
  );
  $$("[data-purge]").forEach(
    (b) =>
      (b.onclick = () => {
        trash = trash.filter((x) => x.id !== b.dataset.purge);
        persist();
        renderTrash();
        toast("已永久删除演示记录");
      }),
  );
}
function renderClaims() {
  if (!$("#reimburseOutput")) return;
  const pending = invoices.filter((x) => x.status !== "linked"),
    linked = invoices.filter((x) => x.status === "linked"),
    pendingAmount = pending.reduce((s, x) => s + Number(x.amount || 0), 0);
  $("#reimburseClaimTotal").textContent = String(claims.length).padStart(
    2,
    "0",
  );
  $("#reimbursePendingTotal").textContent = String(pending.length).padStart(
    2,
    "0",
  );
  $("#reimburseLinkedTotal").textContent = String(linked.length).padStart(
    2,
    "0",
  );
  $("#heroPendingCount").textContent = String(pending.length).padStart(2, "0");
  $("#reimburseAmount").textContent = "¥" + pendingAmount.toFixed(2);
  $("#reimburseRecordBadge").textContent = claims.length;
  $("#reimburseOutput").innerHTML = claims.length
    ? '<div class="claim-output-toolbar"><span>共 ' +
      claims.length +
      " 份本地报销单</span><span>已归档 " +
      linked.length +
      " 张发票</span></div>" +
      claims
        .map((c) => {
          const total = c.items.reduce((s, x) => s + Number(x.amount || 0), 0);
          return (
            '<article class="claim-card reimbursement-claim-card"><div class="claim-header"><div class="claim-mark">▤</div><div class="claim-title"><h3>' +
            esc(c.name) +
            "</h3><small>" +
            esc(c.created) +
            "　·　" +
            c.items.length +
            ' 张发票</small></div><span class="claim-state">已归档</span><button class="claim-export" data-claim-export="' +
            esc(c.id) +
            '">下载汇总表　↓</button></div><div class="claim-card-total"><div><small>报销单金额</small><b>¥' +
            total.toFixed(2) +
            "</b></div><div><small>关联发票</small><b>" +
            String(c.items.length).padStart(2, "0") +
            ' <i>张</i></b></div><button class="claim-expand" aria-expanded="false">查看发票明细　⌄</button></div><div class="claim-items">' +
            c.items
              .map(
                (x) =>
                  '<div class="claim-invoice-line"><i>▤</i><span><b>' +
                  esc(x.seller || x.name || "未命名发票") +
                  "</b><small>" +
                  esc(x.date || "待补日期") +
                  "　·　" +
                  esc(x.category || "未分类") +
                  '</small></span><span class="claim-goods">' +
                  esc(x.goods || "待补充内容") +
                  "</span><strong>¥" +
                  Number(x.amount || 0).toFixed(2) +
                  "</strong></div>",
              )
              .join("") +
            '</div><div class="claim-card-foot"><span>发票关联状态已更新</span><span>演示记录 · 仅保存在本浏览器</span></div></article>'
          );
        })
        .join("")
    : '<div class="claim-empty"><div class="claim-empty-art"><span>▤</span><i>✓</i></div><b>还没有报销单</b><small>先选择待报销发票，再建立报销归档记录。</small><button type="button" id="claimSelectEmpty">选择待报销发票　↗</button></div>';
  $$("[data-claim-export]").forEach(
    (b) =>
      (b.onclick = () => {
        let c = claims.find((x) => x.id === b.dataset.claimExport);
        downloadText(
          c.name + "-汇总.csv",
          [
            ["报销单名称", "日期", "金额", "销售方", "货物服务", "分类"],
            ...c.items.map((x) => [
              c.name,
              x.date,
              x.amount,
              x.seller,
              x.goods,
              x.category,
            ]),
          ]
            .map((row) => row.map(csvCell).join(","))
            .join("\\r\\n"),
        );
        toast("报销单汇总已下载");
      }),
  );
  $$(".claim-expand").forEach(
    (b) =>
      (b.onclick = () => {
        const card = b.closest(".reimbursement-claim-card"),
          open = card.classList.toggle("expanded");
        b.setAttribute("aria-expanded", String(open));
        b.innerHTML = open ? "收起发票明细　⌃" : "查看发票明细　⌄";
      }),
  );
  $("#claimSelectEmpty")?.addEventListener("click", () => {
    navigateToPage("all_invoice");
    setScope("unlinked");
  });
}
function renderHistory() {
  $("#historyList").innerHTML = importHistory.length
    ? importHistory
        .slice()
        .reverse()
        .map(
          (h) =>
            \`<div class="history-row"><span>上传导入 · \${esc(h.date)}</span><b>\${esc(h.count)} 个文件</b></div>\`,
        )
        .join("")
    : "暂无导入记录";
}
$("#addMenu").onclick = () => $("#addDropdown").classList.toggle("open");
$("#emptyAdd").onclick = uploadModal;
$$("[data-action]").forEach(
  (b) =>
    (b.onclick = () => {
      if (b.dataset.action === "upload") uploadModal();
      else toast("此原型只演示上传入口，不连接微信或手机");
    }),
);
$("#filterBtn").onclick = () => $("#filterPanel").classList.toggle("open");
$("#sortBtn").onclick = () => {
  sortAsc = !sortAsc;
  $("#sortHint").textContent = sortAsc
    ? "开票日期：旧到新"
    : "开票日期：新到旧";
  $("#sortBtn").setAttribute("aria-pressed", String(sortAsc));
  render();
};
$("#searchBtn").onclick = render;
$("#searchInput").oninput = render;
["dateFilter", "reimburseFilter", "minAmount", "maxAmount"].forEach(
  (id) => ($("#" + id).onchange = render),
);
$("#clearFilters").onclick = () => {
  $("#searchInput").value = "";
  $("#dateFilter").value = "all";
  $("#reimburseFilter").value = "all";
  $("#minAmount").value = "";
  $("#maxAmount").value = "";
  render();
};
$("#invoiceList").onclick = (e) => {
  let row = e.target.closest(".invoice-row");
  if (!row) return;
  let x = invoices.find((v) => v.id === row.dataset.id);
  if (e.target.type === "checkbox") {
    e.stopPropagation();
    e.target.checked ? selected.add(x.id) : selected.delete(x.id);
    return;
  }
  openModal(
    \`<h2>发票详情</h2><div class="review-layout"><div class="preview"><div class="preview-placeholder">▤<br><small>\${esc(x.name)}</small></div></div><div class="review-form"><p><b>金额</b>　¥\${Number(x.amount).toFixed(2)}</p><p><b>开票日期</b>　\${esc(x.date)}</p><p><b>销售方</b>　\${esc(x.seller)}</p><p><b>购买方</b>　\${esc(x.buyer)}</p><p><b>货物/服务</b>　\${esc(x.goods)}</p><p><b>分类</b>　\${esc(x.category)}</p><p><b>查验状态</b>　\${esc(x.verification === "模拟查验" ? "模拟记录（非真实核验）" : "未查验")}</p><p><b>所在文件夹</b>　<span id="detailFolderName">\${esc(x.folder ? folders.find((f) => f.id === x.folder)?.name || "未归档" : "未归档")}</span></p><div class="modal-actions"><button class="secondary" id="editInvoice">编辑信息</button><button class="secondary" id="deleteInvoice">移至回收站</button></div></div></div>\`,
  );
  $("#editInvoice").onclick = () => editInvoice(x);
  $("#deleteInvoice").onclick = () => {
    invoices = invoices.filter((v) => v.id !== x.id);
    trash.push(x);
    persist();
    closeModal();
    render();
    toast("已移至回收站");
  };
};
function editInvoice(x) {
  openModal(
    \`<h2>编辑发票信息</h2><form class="review-form" id="editForm"><label>开票日期<input name="date" type="date" required value="\${esc(x.date)}"></label><label>金额<input name="amount" type="number" step="0.01" min="0.01" max="999999999.99" required value="\${Number(x.amount || 0).toFixed(2)}"></label><label>销售方<input name="seller" value="\${esc(x.seller)}"></label><label>购买方<input name="buyer" value="\${esc(x.buyer)}"></label><label>货物/服务<input name="goods" value="\${esc(x.goods)}"></label><label>分类<input name="category" value="\${esc(x.category)}"></label></form><div class="modal-actions"><button class="secondary" id="modalCancel">取消</button><button class="primary" id="saveEdit">保存修改</button></div>\`,
  );
  $("#modalCancel").onclick = closeModal;
  $("#saveEdit").onclick = () => {
    let f = new FormData($("#editForm")),
      amount = Number(f.get("amount")),
      seller = String(f.get("seller") || "").trim();
    if (
      !f.get("date") ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      amount > 999999999.99 ||
      !seller
    ) {
      toast("请检查开票日期、正数金额和销售方");
      return;
    }
    Object.assign(x, {
      date: f.get("date"),
      amount,
      seller,
      buyer: String(f.get("buyer") || "").trim(),
      goods: String(f.get("goods") || "").trim(),
      category: String(f.get("category") || "").trim(),
    });
    persist();
    render();
    closeModal();
    toast("发票信息已保存");
  };
}
$("#modalClose").onclick = closeModal;
$("#modalBackdrop").onclick = (e) => {
  if (e.target.id === "modalBackdrop") closeModal();
};
document.addEventListener("keydown", (e) => {
  if (!$("#modalBackdrop").classList.contains("open")) return;
  if (e.key === "Escape") {
    closeModal();
    return;
  }
  if (e.key === "Tab") {
    const items = [
      ...$("#modalBackdrop").querySelectorAll(
        'button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[href],[tabindex]:not([tabindex=\\"-1\\"])',
      ),
    ].filter((el) => el.offsetParent !== null);
    if (!items.length) return;
    const first = items[0],
      last = items.at(-1);
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
});
document.querySelectorAll("[data-back]").forEach(
  (button) => (button.onclick = () => navigateToPage("all_invoice")),
);
$("#newFolder").onclick = newFolder;
$("#projectShareNav").onclick = (event) => {
  event.preventDefault();
  navigateToPage("projectShare");
};
$("#connectMail").onclick = () =>
  confirm("演示原型不会读取邮箱内容。确定查看模拟授权状态？") &&
  toast("演示状态：未连接邮箱");
$("#verifyBtn").onclick = () => {
  $("#verifyResult").textContent =
    "模拟查验结果：待核实。此结果不代表税务机关真实查验。";
  $("#verifyResult").style.color = "#c77942";
};
$("#makeReimburse").onclick = () => {
  $("#reimburseOutput").innerHTML =
    \`<div class="history-row">演示报销清单　\${invoices.length} 张发票　合计 ¥\${invoices.reduce((s, x) => s + Number(x.amount || 0), 0).toFixed(2)}</div>\`;
  toast("已生成本地演示报销清单");
};
$("#accountMenu").onclick = () => toast("本地演示用户");
window.addEventListener("hashchange", syncPageFromHash);
syncPageFromHash();
$("#prevPage").onclick = () => {
  if (currentPage > 1) {
    currentPage--;
    render();
  }
};
$("#nextPage").onclick = () => {
  currentPage++;
  render();
};
$("#pageSize").onchange = () => {
  currentPage = 1;
  render();
};
$("#makeReimburse").onclick = () => {
  const items = invoices.filter(
    (x) => selected.has(x.id) && x.status !== "linked",
  );
  if (!items.length) {
    toast("请先在发票列表勾选未关联的发票");
    return;
  }
  const name =
    $("#reimburseName").value.trim() ||
    \`报销单 \${new Date().toLocaleDateString("zh-CN")}\`;
  if (name.length > 100) {
    toast("报销单名称不能超过 100 个字符");
    return;
  }
  const claim = {
    id: createId(),
    name,
    created: new Date().toLocaleString("zh-CN"),
    items: items.map((x) => ({ ...x })),
  };
  claims.push(claim);
  items.forEach((x) => {
    x.status = "linked";
    x.claimId = claim.id;
  });
  selected.clear();
  persist();
  render();
  toast(\`已创建「\${name}」，关联 \${items.length} 张发票\`);
};
$("#verifyBtn").onclick = () => {
  const number = $("#verifyNumber").value.trim(),
    amount = $("#verifyAmount").value.trim();
  if (!number || !amount) {
    $("#verifyResult").textContent = "未完成模拟查验：请填写发票号码和金额。";
    $("#verifyResult").className = "verification-result pending";
    return;
  }
  const item = invoices.find((x) => x.number === number) || invoices[0];
  if (item) {
    item.verification = "模拟查验";
    item.verifyAt = new Date().toLocaleString("zh-CN");
    persist();
    render();
  }
  $("#verifyResult").textContent =
    "模拟结果：未连接税务平台，本结果不代表发票真伪。";
  $("#verifyResult").className = "verification-result pending";
};
$$("[data-action]").forEach((b) => {
  const key =
    b.dataset.action === "upload"
      ? "upload"
      : b.dataset.action === "wechat"
        ? "mail"
        : "camera";
  const t = b.textContent.trim().replace(/^[^\\u4e00-\\u9fa5]+/, "");
  b.innerHTML = \`\${svgIcon(key)}<span>\${esc(t)}</span>\`;
});
/* Impeccable layout pass: task hierarchy, explicit archive paths, and clear local states. */
let activeScope = "all";
const invoiceIcon = (name) => {
  const paths = {
    folder: '<path d="M3 6.5h7l2 2h9v10H3z"/><path d="M3 9h18"/>',
    all: '<path d="M4 5h16v14H4z"/><path d="M7 9h10M7 12h10M7 15h7"/>',
    claim: '<path d="M6 3.5h12v17l-6-3-6 3z"/><path d="M9 8h6M9 11h6"/>',
    pending: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/>',
    linked: '<circle cx="12" cy="12" r="8.5"/><path d="m8 12 2.5 2.5L16 9"/>',
    projectShare:
      '<circle cx="8" cy="8" r="3"/><circle cx="17" cy="7" r="2.5"/><path d="M2.5 19a5.5 5.5 0 0 1 11 0m1-7.5a4.5 4.5 0 0 1 7 3.5"/>',
    personalShare:
      '<circle cx="10" cy="8" r="3.5"/><path d="M3 20a7 7 0 0 1 14 0m1-11h4m-2-2 2 2-2 2"/>',
    tools: '<path d="M4 5h16v14H4z"/><path d="M8 9h8M8 12h8M8 15h5"/>',
    verify:
      '<path d="M12 3 20 6v5c0 5-3.3 8-8 10-4.7-2-8-5-8-10V6z"/><path d="m8.5 11.5 2.3 2.3 4.7-5"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7"/>',
    history:
      '<path d="M4 12a8 8 0 1 0 2.4-5.7L4 8"/><path d="M4 4v4h4m4-1v5l3 2"/>',
  };
  return \`<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">\${paths[name] || paths.all}</svg>\`;
};
const setScope = (scope, id = "") => {
  activeScope = scope;
  activeFolder = id;
  currentPage = 1;
  $$("[data-scope]").forEach((a) =>
    a.classList.toggle(
      "active",
      a.dataset.scope === scope &&
        (scope !== "folder" || a.dataset.folder === id),
    ),
  );
  render();
};
function updateSelectionActions() {
  const box = $("#selectionActions"),
    ids = [...selected].filter((id) =>
      invoices.some((x) => x.id === id && x.status !== "linked"),
    );
  if (!box) return;
  box.hidden = !ids.length;
  const shareIds = ids.filter((id) => {
    const invoice = invoices.find((item) => item.id === id);
    return invoice?.file_url && !invoice.is_shared;
  });
  box.innerHTML = ids.length
    ? \`<span>\${ids.length} 张待报销发票已选</span><button class=\\"selection-primary\\" id=\\"selectionClaim\\">创建报销单</button>\${shareIds.length ? \`<button class=\\"selection-quiet\\" id=\\"selectionShare\\">分享到共享（\${shareIds.length}）</button>\` : ""}<label class=\\"move-folder-label\\">归档到 <select id=\\"moveFolderSelect\\" aria-label=\\"选择归档文件夹\\"><option value=\\"\\">选择文件夹…</option>\${folders.map((f) => \`<option value=\\"\${esc(f.id)}\\">\${esc(f.name)}</option>\`).join("")}</select></label>\${folders.length ? "" : '<button class=\\"selection-quiet\\" id=\\"selectionNewFolder\\">新建文件夹</button>'}<button class=\\"selection-quiet\\" id=\\"selectionClear\\">取消选择</button>\`
    : "";
  $("#selectionClaim")?.addEventListener("click", () => navigateToPage("reimburse"));
  $("#selectionShare")?.addEventListener("click", async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    let sharedCount = 0;
    for (const id of shareIds) {
      try {
        await window.invoiceApi.share(id);
        const invoice = invoices.find((item) => item.id === id);
        if (invoice) invoice.is_shared = true;
        sharedCount += 1;
      } catch (error) {
        toast(error instanceof Error ? error.message : "发票共享失败");
      }
    }
    selected.clear();
    persist();
    render();
    if (sharedCount) {
      toast(\`已将 \${sharedCount} 张发票分享到共享发票\`);
      document.dispatchEvent(new Event("shared-invoices:uploaded"));
    }
  });
  $("#moveFolderSelect")?.addEventListener("change", (e) => {
    if (e.target.value) moveInvoices(ids, e.target.value);
  });
  $("#selectionNewFolder")?.addEventListener("click", newFolder);
  $("#selectionClear")?.addEventListener("click", () => {
    selected.clear();
    render();
  });
}
function moveInvoices(ids, folderId) {
  const f = folders.find((x) => x.id === folderId);
  if (!f) return;
  invoices.forEach((x) => {
    if (ids.includes(x.id) && x.status !== "linked") x.folder = folderId;
  });
  persist();
  selected.clear();
  toast(\`\\u5df2\\u5f52\\u6863\\u5230\\u300c\${f.name}\\u300d\`);
  render();
}
function createClaimFromSelection() {
  const items = invoices.filter(
    (x) => selected.has(x.id) && x.status !== "linked",
  );
  if (!items.length) {
    toast("请先在发票列表勾选待报销发票");
    return;
  }
  const name =
    $("#reimburseName").value.trim() ||
    \`报销单 \${new Date().toLocaleDateString("zh-CN")}\`;
  if (name.length > 100) {
    toast("报销单名称不能超过 100 个字符");
    return;
  }
  const claim = {
    id: createId(),
    name,
    created: new Date().toLocaleString("zh-CN"),
    items: items.map((x) => ({ ...x })),
  };
  claims.push(claim);
  items.forEach((x) => {
    x.status = "linked";
    x.claimId = claim.id;
  });
  persist();
  selected.clear();
  $("#reimburseName").value = "";
  render();
  toast(\`已创建「\${name}」，关联 \${items.length} 张发票\`);
}
function detailInvoice(x) {
  const folderId = x.folder || "";
  openModal(
    \`<h2>\\u53d1\\u7968\\u8be6\\u60c5</h2><div class="detail-grid"><p><b>\\u91d1\\u989d</b><strong>\\u00a5\${Number(x.amount || 0).toFixed(2)}</strong></p><p><b>\\u5f00\\u7968\\u65e5\\u671f</b>\${esc(x.date || "\\u5f85\\u8865\\u5145")}</p><p><b>\\u9500\\u552e\\u65b9</b>\${esc(x.seller || "\\u5f85\\u8865\\u5145")}</p><p><b>\\u8d2d\\u4e70\\u65b9</b>\${esc(x.buyer || "\\u5f85\\u8865\\u5145")}</p><p><b>\\u8d27\\u7269 / \\u670d\\u52a1</b>\${esc(x.goods || "\\u5f85\\u8865\\u5145")}</p><p><b>\\u5206\\u7c7b</b>\${esc(x.category || "\\u5f85\\u5206\\u7c7b")}</p><p><b>\\u6240\\u5c5e\\u6587\\u4ef6\\u5939</b><select id="detailFolder" \${x.status === "linked" ? "disabled" : ""}><option value="" \${folderId === "" ? "selected" : ""}>\\u672a\\u5f52\\u6863</option>\${folders.map((f) => \`<option value="\${esc(f.id)}" \${folderId === f.id ? "selected" : ""}>\${esc(f.name)}</option>\`).join("")}</select></p><p><b>\\u53d1\\u7968\\u72b6\\u6001</b><span class="status-pill \${x.status === "linked" ? "status-done" : "status-pending"}">\${x.status === "linked" ? "\\u5df2\\u5173\\u8054\\u62a5\\u9500" : "\\u5f85\\u62a5\\u9500"}</span>\${x.claimId ? \`<small>\\u6240\\u5c5e\\u62a5\\u9500\\u5355\\uff1a\${esc(claims.find((c) => c.id === x.claimId)?.name || "\\u62a5\\u9500\\u5355")}</small>\` : ""}</p><p><b>\\u67e5\\u9a8c\\u8bf4\\u660e</b><span class="status-pill status-verify">\\u4ec5\\u6a21\\u62df\\uff0c\\u4e0d\\u4ee3\\u8868\\u771f\\u5b9e\\u67e5\\u9a8c</span></p></div><div class="modal-actions">\${!x.file_url && x.status !== "linked" ? '<button class="secondary" id="editInvoice">\\u7f16\\u8f91\\u4fe1\\u606f</button><button class="secondary" id="deleteInvoice">\\u79fb\\u81f3\\u56de\\u6536\\u7ad9</button>' : ""}<button class="primary" id="detailDone">\\u5b8c\\u6210</button></div>\`,
  );
  if (x.file_url) {
    const downloadLink = document.createElement("a");
    downloadLink.className = "secondary";
    downloadLink.href = x.file_url;
    downloadLink.textContent = "下载原始发票";
    $("#modalContent .modal-actions")?.prepend(downloadLink);
  }
  if (x.file_url && !x.is_shared) {
    const shareButton = document.createElement("button");
    shareButton.className = "selection-primary";
    shareButton.id = "detailShare";
    shareButton.textContent = "分享到共享";
    $("#modalContent .modal-actions")?.prepend(shareButton);
    shareButton.addEventListener("click", async () => {
      shareButton.disabled = true;
      try {
        await window.invoiceApi.share(x.id);
        x.is_shared = true;
        persist();
        closeModal();
        render();
        toast("已分享到共享发票");
        document.dispatchEvent(new Event("shared-invoices:uploaded"));
      } catch (error) {
        shareButton.disabled = false;
        toast(error instanceof Error ? error.message : "发票共享失败");
      }
    });
  }
  $("#detailFolder")?.addEventListener("change", (e) => {
    if (e.target.value) x.folder = e.target.value;
    else delete x.folder;
    persist();
    render();
    toast("\\u6587\\u4ef6\\u5939\\u5f52\\u6863\\u5df2\\u66f4\\u65b0");
  });
  $("#detailDone").onclick = closeModal;
  $("#editInvoice")?.addEventListener("click", () => editInvoice(x));
  $("#deleteInvoice")?.addEventListener("click", () => {
    if (x.status === "linked") {
      toast(
        "\\u5df2\\u5173\\u8054\\u62a5\\u9500\\u5355\\u7684\\u53d1\\u7968\\u4e0d\\u80fd\\u5220\\u9664",
      );
      return;
    }
    invoices = invoices.filter((v) => v.id !== x.id);
    trash.push(x);
    persist();
    closeModal();
    render();
    toast("\\u5df2\\u79fb\\u81f3\\u56de\\u6536\\u7ad9");
  });
}
function render() {
  const q = $("#searchInput").value.trim().toLowerCase(),
    dateMode = $("#dateFilter").value,
    linkMode = $("#reimburseFilter").value,
    min = Number($("#minAmount").value) || 0,
    max = Number($("#maxAmount").value) || Infinity;
  let rows = invoices.filter((x) => {
    const inScope =
      activeScope === "all" ||
      (activeScope === "unlinked" && x.status !== "linked") ||
      (activeScope === "linked" && x.status === "linked") ||
      (activeScope === "folder" && x.folder === activeFolder);
    return (
      inScope &&
      \`\${x.seller} \${x.buyer} \${x.goods} \${x.category} \${x.name}\`
        .toLowerCase()
        .includes(q) &&
      x.amount >= min &&
      x.amount <= max &&
      (linkMode === "all" ||
        (linkMode === "linked"
          ? x.status === "linked"
          : x.status !== "linked")) &&
      dateOK(x.date, dateMode)
    );
  });
  rows.sort((a, b) =>
    sortAsc
      ? (a.date || "").localeCompare(b.date || "")
      : (b.date || "").localeCompare(a.date || ""),
  );
  const scopeName =
    activeScope === "all"
      ? "全部发票"
      : activeScope === "unlinked"
        ? "待报销"
        : activeScope === "linked"
          ? "已关联"
          : activeScope === "folder"
            ? folders.find((f) => f.id === activeFolder)?.name || "自定义文件夹"
            : "全部发票";
  $("#listHeading").textContent = scopeName;
  $("#scopeFeedback").textContent =
    \`当前视图：\${scopeName} · \${rows.length} 张发票\`;
  const pageSize = Number($("#pageSize").value || 10),
    pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  currentPage = Math.min(currentPage, pageCount);
  const start = (currentPage - 1) * pageSize,
    visible = rows.slice(start, start + pageSize);
  $("#allCount").textContent = invoices.length;
  $("#unlinkedCount").textContent = invoices.filter(
    (x) => x.status !== "linked",
  ).length;
  $("#linkedCount").textContent = invoices.filter(
    (x) => x.status === "linked",
  ).length;
  $("#claimCount").textContent = claims.length;
  $("#summaryTotal").textContent = invoices.length;
  $("#summaryPending").textContent = invoices.filter(
    (x) => x.status !== "linked",
  ).length;
  $("#invoiceList").innerHTML = visible
    .map(
      (x) =>
        \`<article class="invoice-row" data-id="\${esc(x.id)}"><input type="checkbox" \${selected.has(x.id) ? "checked" : ""} \${x.status === "linked" ? 'disabled title="已关联报销单"' : ""} aria-label="选择发票：\${esc(x.seller || x.name)}"><button type="button" class="invoice-row-details" aria-label="查看发票，\${esc(x.seller || x.name)}，金额 ¥\${Number(x.amount || 0).toFixed(2)}，\${x.status === "linked" ? "已关联报销" : "待报销"}"><span class="money"><strong>¥\${Number(x.amount || 0).toFixed(2)}</strong><small>\${esc(x.date || "待补日期")}</small></span><span class="seller">\${esc(x.seller || "待补充销方")}<small>\${esc(x.buyer || "")}</small></span><span class="goods">\${esc(x.goods || x.name)}</span><span class="category">\${esc(x.category || "待分类")}</span><span class="invoice-row-status"><span class="status-pill \${x.status === "linked" ? "status-done" : "status-pending"}">\${x.status === "linked" ? "已关联报销" : "待报销"}</span>\${x.is_shared ? '<small class="shared-tag">已共享</small>' : ""}</span></button></article>\`,
    )
    .join("");
  $("#pageSummary").textContent = rows.length
    ? \`显示 \${start + 1}–\${Math.min(start + pageSize, rows.length)} 条，共 \${rows.length} 条\`
    : "共 0 条";
  $("#pageNumber").textContent = \`\${currentPage} / \${pageCount}\`;
  $("#prevPage").disabled = currentPage <= 1;
  $("#nextPage").disabled = currentPage >= pageCount;
  $("#pagination").hidden = !rows.length;
  $("#emptyState").hidden = !!rows.length;
  $("#emptyState h3").textContent =
    q ||
    dateMode !== "all" ||
    linkMode !== "all" ||
    min ||
    max ||
    activeScope === "folder"
      ? "没有符合条件的发票"
      : "暂未添加发票";
  $("#emptyState p").textContent =
    q ||
    dateMode !== "all" ||
    linkMode !== "all" ||
    min ||
    max ||
    activeScope === "folder"
      ? "调整搜索或筛选条件后再试。"
      : "点击按钮将发票添加到发票库";
  $("#importNotice").hidden = !importHistory.length;
  $("#importNotice").innerHTML = importHistory.length
    ? \`最近导入 \${importHistory.at(-1).count} 个文件　<b>✓ 已添加到本地演示发票库</b>\`
    : "";
  renderTrash();
  renderHistory();
  renderFolders();
  renderClaims();
  updateSelectionActions();
}
const folderIcons = {
  folder: '<path d="M3 6h7l2.5 3H21v10H3z"/><path d="M3 9h18"/>',
  receipt:
    '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h4"/>',
  bag: '<rect x="4" y="8" width="16" height="13" rx="2"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  stamp:
    '<path d="M10 4a2 2 0 1 1 4 0v5l2 3H8l2-3z"/><path d="M5 14h14v6H5zM3 22h18"/>',
  printer:
    '<path d="M7 8V3h10v5M7 17H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-3"/><path d="M7 14h10v7H7zM18 11h.01"/>',
  wrench:
    '<path d="M14 6a6 6 0 0 0-7.5 7.5L3 17a2.1 2.1 0 0 0 3 3l3.5-3.5A6 6 0 0 0 17 9l-4 4-3-3z"/>',
  plane:
    '<path d="m3 14 8-2V4a2 2 0 0 1 4 0v8l6 2v2l-6-1v4l2 2v1l-4-1-4 1v-1l2-2v-4l-8 1z"/>',
  coffee:
    '<path d="M4 9h13v7a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 11h2a2 2 0 0 1 0 5h-2M7 3v3m4-3v3m4-3v3"/>',
  phone:
    '<path d="M7 3h3l2 5-2 2a15 15 0 0 0 4 4l2-2 5 2v3a2 2 0 0 1-2 2C10 19 5 14 4 5a2 2 0 0 1 3-2z"/>',
  bed: '<path d="M3 20V5m0 11h18v4M3 12h5a3 3 0 0 1 3 3v1m0-4h6a4 4 0 0 1 4 4M7 12V8h4a3 3 0 0 1 3 3v1"/>',
  monitor:
    '<rect x="3" y="4" width="18" height="13" rx="1"/><path d="M8 21h8m-4-4v4"/>',
  gift: '<path d="M3 10h18v11H3zM2 7h20v3H2zM12 7v14"/><path d="M12 7H7a2 2 0 1 1 2-2c0 1 1 2 3 2zm0 0h5a2 2 0 1 0-2-2c0 1-1 2-3 2z"/>',
  bedside:
    '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  tag: '<path d="M3 4h9l9 9-8 8-10-10z"/><circle cx="8" cy="9" r="1"/>',
  book: '<path d="M4 5a3 3 0 0 1 3-3h13v18H7a3 3 0 0 0-3 3z"/><path d="M4 5v18M8 6h8M8 10h8"/>',
  car: '<path d="m4 12 2-5h12l2 5 2 2v5h-2v-2H4v2H2v-5z"/><circle cx="6" cy="15" r="1"/><circle cx="18" cy="15" r="1"/><path d="M7 7l1-3h8l1 3"/>',
  heart:
    '<path d="M20.8 8.7c0 5.2-8.8 11-8.8 11s-8.8-5.8-8.8-11a4.6 4.6 0 0 1 8.8-1.8 4.6 4.6 0 0 1 8.8 1.8z"/>',
};
const folderIcon = (name) =>
  '<svg class="folder-glyph folder-glyph-' +
  (folderIcons[name] ? name : "folder") +
  '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
  (folderIcons[name] || folderIcons.folder) +
  "</svg>";
const folderIconOptions = [
  "folder",
  "receipt",
  "bag",
  "stamp",
  "printer",
  "wrench",
  "plane",
  "coffee",
  "phone",
  "bed",
  "monitor",
  "gift",
];
const folderIconLabels = {
  folder: "文件夹",
  receipt: "票据",
  bag: "手提包",
  stamp: "印章",
  printer: "打印机",
  wrench: "工具",
  plane: "差旅",
  coffee: "餐饮",
  phone: "通讯",
  bed: "住宿",
  monitor: "设备",
  gift: "礼品",
};
function openFolderDialog(folder = null) {
  let selectedIcon =
    folder?.icon && folderIcons[folder.icon] ? folder.icon : "folder";
  const title = folder ? "编辑文件夹" : "添加发票夹";
  const iconButtons = folderIconOptions
    .map(
      (name) =>
        '<button type="button" class="folder-icon-option ' +
        (selectedIcon === name ? "selected" : "") +
        '" data-folder-icon-choice="' +
        name +
        '" aria-label="' +
        name +
        '" aria-pressed="' +
        (selectedIcon === name) +
        '">' +
        folderIcon(name) +
        "</button>",
    )
    .join("");
  openModal(
    '<form class="folder-dialog" id="folderForm"><h2>' +
      title +
      '</h2><label class="folder-name-label" for="folderName">文件夹名称</label><input id="folderName" name="folderName" maxlength="60" required autocomplete="off" placeholder="请输入发票夹名称" value="' +
      esc(folder?.name || "") +
      '"><div class="folder-icon-label">文件夹图标</div><div class="folder-icon-grid" id="folderIconGrid" role="group" aria-label="选择文件夹图标">' +
      iconButtons +
      '</div><div class="modal-actions"><button type="button" class="secondary" id="folderCancel">取消</button><button type="submit" class="primary" id="folderConfirm" disabled>确认</button></div></form>',
  );
  $("#modalBackdrop").classList.add("folder-modal");
  $("#modalBackdrop").classList.remove("folder-compact");
  const nameInput = $("#folderName"),
    confirmButton = $("#folderConfirm"),
    form = $("#folderForm");
  const updateConfirm = () => {
    confirmButton.disabled = !nameInput.value.trim();
  };
  updateConfirm();
  nameInput.oninput = updateConfirm;
  requestAnimationFrame(() => nameInput.focus());
  $("#folderIconGrid").onclick = (e) => {
    const button = e.target.closest("[data-folder-icon-choice]");
    if (!button) return;
    selectedIcon = button.dataset.folderIconChoice;
    $$("[data-folder-icon-choice]").forEach((item) => {
      const selected = item === button;
      item.classList.toggle("selected", selected);
      item.setAttribute("aria-pressed", String(selected));
    });
  };
  $("#folderCancel").onclick = closeModal;
  form.onsubmit = (e) => {
    e.preventDefault();
    const clean = nameInput.value.trim();
    if (!clean) {
      nameInput.focus();
      return;
    }
    if (
      folders.some(
        (item) =>
          item.id !== folder?.id &&
          item.name.toLocaleLowerCase() === clean.toLocaleLowerCase(),
      )
    ) {
      toast("已有同名文件夹，请换一个名称");
      nameInput.focus();
      return;
    }
    if (folder) {
      folder.name = clean;
      folder.icon = selectedIcon;
    } else {
      folders.push({ id: createId(), name: clean, icon: selectedIcon });
    }
    persist();
    closeModal();
    render();
    toast(folder ? "文件夹已更新" : "文件夹已创建");
  };
}
function removeFolder(folder) {
  if (
    !confirm(
      "\\u5220\\u9664\\u6b64\\u6587\\u4ef6\\u5939\\uff1f\\u5176\\u4e2d\\u53d1\\u7968\\u5c06\\u4fdd\\u7559\\u5728\\u5168\\u90e8\\u53d1\\u7968\\u4e2d\\u3002",
    )
  )
    return;
  invoices.forEach((x) => {
    if (x.folder === folder.id) delete x.folder;
  });
  folders = folders.filter((x) => x.id !== folder.id);
  if (activeScope === "folder" && activeFolder === folder.id) {
    activeScope = "all";
    activeFolder = "";
  }
  persist();
  closeModal();
  render();
  toast(
    "\\u6587\\u4ef6\\u5939\\u5df2\\u5220\\u9664\\uff0c\\u53d1\\u7968\\u5df2\\u4fdd\\u7559\\u5728\\u5168\\u90e8\\u53d1\\u7968\\u4e2d",
  );
}
function renderFolders() {
  const host = $("#customFolders");
  if (!host) return;
  host.innerHTML = folders
    .map(
      (f) =>
        '<div class="folder-row"><a class="nav-item ' +
        (activeScope === "folder" && activeFolder === f.id ? "active" : "") +
        '" href="#all_invoice" data-folder="' +
        esc(f.id) +
        '" data-scope="folder"><i class="nav-icon" data-custom-icon="' +
        (folderIcons[f.icon] ? f.icon : "folder") +
        '" aria-hidden="true">' +
        folderIcon(f.icon) +
        "</i>" +
        esc(f.name) +
        '<span class="count">' +
        invoices.filter((x) => x.folder === f.id).length +
        '</span></a><button class="folder-menu" data-folder-menu="' +
        esc(f.id) +
        '" aria-label="' +
        esc(f.name) +
        '文件夹操作">•••</button></div>',
    )
    .join("");
  host.querySelectorAll("[data-folder]").forEach(
    (a) =>
      (a.onclick = (e) => {
        e.preventDefault();
        setScope("folder", a.dataset.folder);
      }),
  );
  host.querySelectorAll("[data-folder-menu]").forEach(
    (b) =>
      (b.onclick = () => {
        const folder = folders.find((x) => x.id === b.dataset.folderMenu);
        if (!folder) return;
        openModal(
          '<div class="folder-settings"><h2>' +
            esc(folder.name) +
            '</h2><p>管理这个文件夹及其中的发票。</p><div class="folder-settings-actions"><button type="button" class="secondary" id="renameFolder">重命名或更换图标</button><button type="button" class="secondary folder-delete" id="deleteFolder">删除文件夹</button></div></div>',
        );
        $("#modalBackdrop").classList.add("folder-modal", "folder-compact");
        $("#renameFolder").onclick = () => openFolderDialog(folder);
        $("#deleteFolder").onclick = () => removeFolder(folder);
      }),
  );
}
function newFolder() {
  openFolderDialog();
}
$("#headingAdd").onclick = uploadModal;
$("#filterBtn").onclick = () => {
  const open = $("#filterPanel").classList.toggle("open");
  $("#filterBtn").setAttribute("aria-expanded", String(open));
};
$("#invoiceList").onclick = (e) => {
  const row = e.target.closest(".invoice-row");
  if (!row) return;
  const x = invoices.find((v) => v.id === row.dataset.id);
  if (e.target.type === "checkbox") {
    e.stopPropagation();
    e.target.checked ? selected.add(x.id) : selected.delete(x.id);
    updateSelectionActions();
    return;
  }
  if (e.target.closest(".invoice-row-details")) detailInvoice(x);
};
$("#makeReimburse").onclick = createClaimFromSelection;
$("#verifyBtn").onclick = () => {
  const number = $("#verifyNumber").value.trim(),
    date = $("#verifyDate").value.trim(),
    result = $("#verifyResult");
  if (!number || !/^[0-9]{8}$/.test(date)) {
    result.textContent =
      "请填写发票号码和 8 位开票日期（YYYYMMDD）后查看模拟流程。";
    result.className = "verification-result-note is-warning";
    toast("请补充必填信息");
    return;
  }
  result.textContent = "本地模拟已提交：未连接税务平台，无法判断发票真伪。";
  result.className = "verification-result-note is-demo";
  toast("仅完成界面演示，没有执行真实查验");
};
$("#scanInvoice").onclick = () =>
  toast("本地演示未连接摄像头，扫码查验暂不可用");
$$("[data-scroll-to]").forEach(
  (button) =>
    (button.onclick = () =>
      $("#" + button.dataset.scrollTo)?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      })),
);
$("#verificationForm").onreset = () => {
  const result = $("#verifyResult");
  result.textContent = "填写发票号码和开票日期，可查看本地模拟交互结果。";
  result.className = "verification-result-note";
};
$("#newFolder").onclick = newFolder;
document.addEventListener("click", (event) => {
  const link = event.target.closest?.("[data-scope]");
  if (!link) return;
  event.preventDefault();
  navigateToPage("all_invoice");
  setScope(link.dataset.scope, link.dataset.folder || "");
});
$("#sortBtn").setAttribute("aria-label", "切换开票日期排序");
$("#sortBtn").setAttribute("aria-pressed", String(sortAsc));
$("#searchBtn").setAttribute("aria-label", "搜索发票");
$$(".nav-icon").forEach((el) => {
  el.innerHTML = invoiceIcon(el.dataset.navIcon || "folder");
});
$$(".nav-item").forEach((a) =>
  a.setAttribute("aria-label", a.textContent.replace(/\\s+/g, " ").trim()),
);

async function loadUserInvoices() {
  if (!window.invoiceApi) return;
  try {
    const result = await window.invoiceApi.list();
    const localById = new Map(invoices.map((invoice) => [String(invoice.id), invoice]));
    invoices = result.invoices.map((invoice) => {
      const localInvoice = localById.get(String(invoice.id));
      return {
        ...localInvoice,
        ...invoice,
        status: localInvoice?.status || invoice.status || "unlinked",
        color: localInvoice?.color || "#f4f1ec",
      };
    });
    persist();
    render();
  } catch (error) {
    invoices = [];
    selected.clear();
    render();
    toast(error instanceof Error ? error.message : "个人发票列表加载失败");
  }
}

render();
loadUserInvoices();
`,Rc=`
(()=>{const $=s=>document.querySelector(s);function goPending(){if(typeof showPage==='function')showPage();document.querySelector('[data-scope="unlinked"]')?.click();document.querySelector('#workspace')?.scrollTo({top:0,behavior:'smooth'})}$('#selectPendingInvoices')?.addEventListener('click',goPending);$('#selectPendingInvoices2')?.addEventListener('click',goPending);$('#makeReimburse')?.setAttribute('title','先勾选待报销发票后创建本地报销单');})();




(()=>{const $=s=>document.querySelector(s);$('#dashboardAdd')?.addEventListener('click',()=>$('#headingAdd')?.click());$('#newFolderTop')?.addEventListener('click',()=>$('#newFolder')?.click());$('#organizeTip')?.addEventListener('click',()=>$('#newFolder')?.click());const sync=()=>{let total=Number($('#allCount')?.textContent||0),pending=Number($('#unlinkedCount')?.textContent||0),linked=Number($('#linkedCount')?.textContent||0);$('#heroInvoiceTotal').textContent=String(total).padStart(2,'0');$('#summaryTotal').textContent=total;$('#summaryPending').textContent=pending;$('#summaryLinked').textContent=linked;let sum=[...document.querySelectorAll('#invoiceList .invoice-row')].filter(r=>r.querySelector('.status-pill.status-pending')).reduce((a,r)=>a+Number((r.querySelector('.money strong')?.textContent||'').replace(/[^0-9.]/g,'')),0);$('#dashboardPendingAmount').textContent=sum.toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2})};new MutationObserver(sync).observe($('#invoiceList'),{childList:true});new MutationObserver(sync).observe($('#allCount'),{childList:true,characterData:true,subtree:true});sync()})();
`,zc=`(() => {
  const $ = (selector) => document.querySelector(selector);
  const list = $("#sharedInvoiceList");
  const count = $("#sharedInvoiceCount");
  const emptyState = $("#sharedInvoiceEmpty");
  const errorState = $("#sharedInvoiceError");
  const prompt = $("#sharedInvoicePrompt");
  const content = $("#sharedInvoiceContent");
  let invoices = [];
  let selectedId = null;

  if (!list) return;

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[character],
    );
  }

  function renderDetail() {
    const invoice = invoices.find((item) => item.id === selectedId);
    prompt.hidden = Boolean(invoice);
    content.hidden = !invoice;
    list.querySelectorAll("[data-invoice-id]").forEach((button) => {
      button.classList.toggle("selected", button.dataset.invoiceId === selectedId);
      button.setAttribute("aria-pressed", String(button.dataset.invoiceId === selectedId));
    });
    if (!invoice) return;

    $("#sharedInvoiceTitle").textContent = invoice.name;
    const preview = $("#sharedInvoicePreview");
    const fileUrl = escapeHtml(invoice.file_url);
    if (invoice.mime_type?.startsWith("image/")) {
      preview.innerHTML = \`<img src="\${fileUrl}" alt="\${escapeHtml(invoice.name)}">\`;
    } else if (invoice.mime_type === "application/pdf") {
      preview.innerHTML = \`<iframe src="\${fileUrl}" title="\${escapeHtml(invoice.name)}"></iframe>\`;
    } else {
      preview.innerHTML = \`<a class="shared-file-download" href="\${fileUrl}" target="_blank" rel="noopener">当前浏览器无法预览此文件，点击打开</a>\`;
    }

    const fields = [
      ["开票日期", String(invoice.date || "").replaceAll("-", "/")],
      ["发票金额（元）", Number(invoice.amount || 0).toFixed(2)],
      ["销售方", invoice.seller],
      ["购买方", invoice.buyer],
      ["货物/服务", invoice.goods],
      ["分类", invoice.category],
    ];
    $("#sharedInvoiceFields").innerHTML = fields
      .map(
        ([label, value]) =>
          \`<div class="shared-invoice-field"><dt>\${escapeHtml(label)}</dt><dd>\${escapeHtml(value || "—")}</dd></div>\`,
      )
      .join("");
    $("#sharedInvoiceUploader").textContent = \`由 \${invoice.uploaded_by} 上传 · \${invoice.uploaded_at}\`;
  }

  function renderList() {
    count.textContent = String(invoices.length).padStart(2, "0");
    emptyState.hidden = invoices.length > 0;
    list.innerHTML = invoices
      .map(
        (invoice) => \`
          <button class="shared-invoice-card" type="button" data-invoice-id="\${escapeHtml(invoice.id)}" aria-pressed="false">
            <span class="shared-invoice-icon" aria-hidden="true">票</span>
            <span class="shared-invoice-summary">
              <strong>\${escapeHtml(invoice.name)}</strong>
              <small>\${escapeHtml(invoice.date)} · \${escapeHtml(invoice.seller)}</small>
            </span>
            <span class="shared-invoice-amount">¥\${Number(invoice.amount || 0).toFixed(2)}</span>
          </button>\`,
      )
      .join("");

    if (!invoices.some((invoice) => invoice.id === selectedId)) {
      selectedId = invoices[0]?.id || null;
    }
    renderDetail();
  }

  async function loadInvoices() {
    errorState.hidden = true;
    list.setAttribute("aria-busy", "true");
    try {
      const response = await fetch("/api/invoices", { credentials: "same-origin" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "共享发票加载失败");
      invoices = payload.invoices || [];
      renderList();
    } catch (error) {
      invoices = [];
      renderList();
      errorState.textContent = error instanceof Error ? error.message : "共享发票加载失败，请重试";
      errorState.hidden = false;
    } finally {
      list.removeAttribute("aria-busy");
    }
  }

  list.addEventListener("click", (event) => {
    const button = event.target.closest("[data-invoice-id]");
    if (!button) return;
    selectedId = button.dataset.invoiceId;
    renderDetail();
  });
  $("#sharedInvoiceRefresh").addEventListener("click", loadInvoices);
  document.addEventListener("shared-invoices:open", loadInvoices);
  document.addEventListener("shared-invoices:uploaded", loadInvoices);

  if (location.hash === "#projectShare") loadInvoices();
})();
`;async function Bc(e){let t;try{t=await e.json()}catch{throw Error(`服务器返回了无法识别的响应，请检查 Flask 接口`)}if(!e.ok){let n=typeof t==`object`&&t&&`error`in t?String(t.error):`请求失败（HTTP ${e.status}）`;throw Error(n)}return t}var Vc={async recognize(e){let t=new FormData;return t.append(`file`,e,e.name),Bc(await fetch(`/api/invoices/recognize`,{method:`POST`,body:t,credentials:`same-origin`}))},async save(e,t){let n=new FormData;return n.append(`file`,e,e.name),n.append(`invoice_date`,t.invoice_date),n.append(`amount`,t.amount),n.append(`seller`,t.seller),n.append(`buyer`,t.buyer),n.append(`goods`,t.goods),n.append(`category`,t.category),Bc(await fetch(`/api/user/invoices`,{method:`POST`,body:n,credentials:`same-origin`}))},async list(){return Bc(await fetch(`/api/user/invoices`,{method:`GET`,credentials:`same-origin`}))},async share(e){return Bc(await fetch(`/api/user/invoices/${encodeURIComponent(e)}/share`,{method:`POST`,credentials:`same-origin`}))}},Hc=Wn({__name:`WorkspaceView`,setup(e){return ar(()=>{let e=window;if(e.invoiceApi=Vc,e.__invoiceWorkspaceInitialized)return;e.__invoiceWorkspaceInitialized=!0;let t=document.createElement(`script`);t.textContent=`${Lc}\n${Rc}\n${zc}`,document.body.append(t)}),(e,t)=>(Ii(),Vi(W,null,[t[0]||=Xi(`<header class="topbar"><a class="brand" href="#all_invoice"><span class="logo" aria-hidden="true">票</span><span class="brand-name">票夹<small>INVOICE BOX</small></span></a><div class="top-context">个人发票库 <span>·</span> 服务器同步</div><div class="account"><span class="avatar">林</span><span>当前用户<small>发票同步到服务器</small></span><button id="accountMenu" aria-label="用户菜单"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7 5 5 5-5"></path></svg></button></div></header> <aside class="sidebar" aria-label="发票工作台导航"><button class="add-trigger" id="addMenu"><span>＋ 添加发票</span><span>⌄</span></button><div class="dropdown" id="addDropdown"><button data-action="upload">上传发票文件</button><button data-action="wechat">微信发票夹添加</button><button data-action="camera">手机拍照添加</button></div><div class="nav-group-label">发票库</div><a class="nav-item active" href="#all_invoice" data-scope="all"><i class="nav-icon" data-nav-icon="all" aria-hidden="true"></i>全部发票 <span class="count" id="allCount">2</span></a><div class="nav-group-label nav-group-spaced">处理与归档</div><a class="nav-item" href="#reimburse"><i class="nav-icon" data-nav-icon="claim" aria-hidden="true"></i>报销单 <span class="count" id="claimCount">0</span></a><a class="nav-item sub" href="#all_invoice" data-scope="unlinked"><i class="nav-icon" data-nav-icon="pending" aria-hidden="true"></i>待报销 <span class="count" id="unlinkedCount">2</span></a><a class="nav-item sub" href="#all_invoice" data-scope="linked"><i class="nav-icon" data-nav-icon="linked" aria-hidden="true"></i>已关联 <span class="count" id="linkedCount">0</span></a><div class="nav-group-label nav-group-spaced">发票共享</div><a class="nav-item sub" id="projectShareNav" href="#projectShare"><i class="nav-icon" data-nav-icon="projectShare" aria-hidden="true"></i>共享发票</a><div class="nav-group-label nav-group-spaced">工具</div><a class="nav-item" href="#verify"><i class="nav-icon" data-nav-icon="verify" aria-hidden="true"></i>模拟查验说明</a><a class="nav-item" href="#mail"><i class="nav-icon" data-nav-icon="mail" aria-hidden="true"></i>收票邮箱</a><a class="nav-item" href="#trash"><i class="nav-icon" data-nav-icon="trash" aria-hidden="true"></i>回收站</a><a class="nav-item" href="#imports"><i class="nav-icon" data-nav-icon="history" aria-hidden="true"></i>导入记录</a><div class="nav-group-label nav-group-spaced folder-head">自定义文件夹 <button id="newFolder" aria-label="新建文件夹">＋</button></div><div id="customFolders"></div></aside> `,4),t[1]||=K(`main`,{id:`workspace`,class:`workspace`},[K(`div`,{hidden:``,"aria-hidden":`true`,inert:``},[K(`div`,{class:`dashboard-welcome`},[K(`div`,null,[K(`div`,{class:`dash-eyebrow`},[K(`i`),J(` MONDAY, MAY 18 / YOUR WORKSPACE`)]),K(`h1`,null,[J(`早上好，林晓 `),K(`span`,null,`✳`)]),K(`p`,null,`把发票收好，报销就会简单一点。`)]),K(`button`,{class:`dash-folder`,id:`newFolderTop`},`＋ 新建文件夹`)]),K(`section`,{class:`dash-hero`},[K(`div`,{class:`dash-copy`},[K(`div`,{class:`dash-kicker`},[K(`i`),J(` 你的发票工作台 / 本地数据`)]),K(`h2`,null,[J(`每一张发票，`),K(`br`),K(`em`,null,`都有自己的位置。`)]),K(`p`,null,`收集、整理，再把报销一步步理清。`),K(`button`,{class:`dash-add`,id:`dashboardAdd`},[J(`添加一张发票 `),K(`b`,null,`↗`)]),K(`span`,{class:`dash-saved`},`✓ 数据保存在此浏览器`)]),K(`div`,{class:`dash-art`,"aria-hidden":`true`},[K(`i`,{class:`dash-orbit orbit-a`}),K(`i`,{class:`dash-orbit orbit-b`}),K(`i`,{class:`dash-orbit orbit-c`}),K(`span`,{class:`dash-float float-a`},[J(`● 发票已归档 `),K(`b`,null,`+1`)]),K(`div`,{class:`dash-receipt`},[K(`div`,{class:`receipt-head`},[K(`b`,null,[K(`i`),J(` 票夹`)]),K(`span`,null,`电子发票`)]),K(`div`,{class:`receipt-rule`}),K(`small`,null,`价税合计`),K(`strong`,null,`¥ 295.00`),K(`div`,{class:`receipt-lines`},[K(`i`),K(`i`),K(`i`)]),K(`div`,{class:`receipt-foot`},[J(`餐饮服务 · 2026.05.05 `),K(`b`,null,`✓`)]),K(`i`,{class:`receipt-scan`})]),K(`span`,{class:`dash-float float-b`},[J(`✳ 智能整理 `),K(`b`,null,`就绪`)]),K(`i`,{class:`dash-cross`},`＋`)]),K(`div`,{class:`dash-foot`},[K(`span`,null,[K(`b`,{id:`heroInvoiceTotal`},`02`),J(` 张发票已收进来`)]),K(`i`),K(`span`,null,[J(`继续整理你的日常账目 `),K(`b`,null,`→`)])])]),K(`section`,{class:`dash-metrics`},[K(`article`,null,[K(`div`,null,[K(`span`,null,`发票总数`),K(`i`,null,`▤`)]),K(`strong`,{id:`summaryTotal`},`2`),K(`small`,null,`张 · 本地发票库`)]),K(`article`,null,[K(`div`,null,[K(`span`,null,`待报销金额`),K(`i`,null,`¥`)]),K(`strong`,null,[J(`¥`),K(`span`,{id:`dashboardPendingAmount`},`423.50`)]),K(`small`,null,[J(`还有 `),K(`b`,{id:`summaryPending`},`2`),J(` 张待整理`)])]),K(`article`,null,[K(`div`,null,[K(`span`,null,`已归档`),K(`i`,null,`✓`)]),K(`strong`,{id:`summaryLinked`},`0`),K(`small`,null,`张 · 关联本地报销单`)]),K(`article`,{class:`progress-metric`},[K(`div`,null,[K(`span`,null,`本月整理进度`),K(`i`,null,`↗`)]),K(`strong`,null,[J(`68`),K(`sup`,null,`%`)]),K(`div`,{class:`dash-progress`},[K(`i`)]),K(`small`,null,`本月目标 9 张 · 已整理 6 张`)])])]),K(`div`,{class:`dashboard-columns`},[K(`section`,{class:`invoice-data`},[K(`section`,{class:`workspace-heading`},[K(`div`,null,[K(`h1`,{id:`listHeading`},`全部发票`),K(`p`,{id:`listSubheading`},`集中查看、整理和跟进你的电子发票。`)]),K(`button`,{class:`primary`,id:`headingAdd`},`＋ 添加发票`)]),K(`div`,{class:`scope-feedback`,id:`scopeFeedback`,"aria-live":`polite`},`当前视图：全部发票`),K(`section`,{class:`toolbar`},[K(`button`,{class:`icon-btn`,id:`sortBtn`,"aria-label":`切换开票日期排序`},[K(`svg`,{viewBox:`0 0 24 24`,"aria-hidden":`true`},[K(`path`,{d:`M8 4v16m0 0-3-3m3 3 3-3M16 20V4m0 0-3 3m3-3 3 3`})]),K(`span`,null,`排序`)]),K(`button`,{class:`icon-btn`,id:`filterBtn`,"aria-label":`展开筛选条件`,"aria-expanded":`false`},[K(`svg`,{viewBox:`0 0 24 24`,"aria-hidden":`true`},[K(`path`,{d:`M4 5h16l-6.5 7.5V19l-5-2v-4.5L4 5Z`})]),K(`span`,null,`筛选`)]),K(`label`,{class:`search`},[K(`input`,{id:`searchInput`,"aria-label":`搜索发票名称、销方、购方、货物或分类`,placeholder:`搜索销方、购方、货物或分类`}),K(`button`,{id:`searchBtn`,"aria-label":`搜索`},[K(`svg`,{viewBox:`0 0 24 24`,"aria-hidden":`true`},[K(`circle`,{cx:`10.5`,cy:`10.5`,r:`6.5`}),K(`path`,{d:`m16 16 4 4`})])])]),K(`span`,{class:`sort-hint`,id:`sortHint`},`开票日期：新到旧`)]),K(`section`,{class:`filter-panel`,id:`filterPanel`},[K(`label`,null,[J(`开票日期 `),K(`select`,{id:`dateFilter`},[K(`option`,{value:`all`},`全部时间`),K(`option`,{value:`recent`},`近六个月`),K(`option`,{value:`older`},`超过六个月 / 待补日期`)])]),K(`label`,null,[J(`发票状态 `),K(`select`,{id:`reimburseFilter`},[K(`option`,{value:`all`},`全部状态`),K(`option`,{value:`unlinked`},`待报销`),K(`option`,{value:`linked`},`已关联`)])]),K(`label`,null,[J(`金额范围 `),K(`input`,{id:`minAmount`,type:`number`,placeholder:`最低`}),J(` — `),K(`input`,{id:`maxAmount`,type:`number`,placeholder:`最高`})]),K(`button`,{class:`clear-btn`,id:`clearFilters`},`清除筛选`)]),K(`div`,{class:`table-head`},[K(`span`),K(`span`,null,`发票金额 / 开票日期`),K(`span`,null,`购销方`),K(`span`,null,`货物 / 服务`),K(`span`,null,`分类`),K(`span`,null,`状态`)]),K(`div`,{id:`selectionActions`,class:`selection-actions`,role:`status`,"aria-live":`polite`,hidden:``}),K(`div`,{id:`importNotice`,class:`import-notice`,hidden:``}),K(`div`,{id:`invoiceList`}),K(`div`,{class:`empty-state`,id:`emptyState`,hidden:``},[K(`div`,{class:`empty-art`},[K(`div`,{class:`paper`},[J(`▤`),K(`hr`),J(`────────`),K(`br`),J(`──────`)]),K(`b`,null,`＋`)]),K(`h3`,null,`暂未添加发票`),K(`p`,null,`点击按钮将发票添加到发票库`),K(`button`,{class:`primary`,id:`emptyAdd`},`＋ 添加发票`)]),K(`div`,{class:`pagination`,id:`pagination`},[K(`span`,{id:`pageSummary`},`显示 1–2 条，共 2 条`),K(`div`,null,[K(`button`,{id:`prevPage`,"aria-label":`上一页`},`‹`),K(`button`,{id:`pageNumber`,class:`current-page`,"aria-current":`page`,disabled:``},`1`),K(`button`,{id:`nextPage`,"aria-label":`下一页`},`›`),K(`select`,{id:`pageSize`,"aria-label":`每页条数`},[K(`option`,{value:`10`},`10 条 / 页`),K(`option`,{value:`20`},`20 条 / 页`)])])])]),K(`aside`,{class:`dashboard-rail`},[K(`article`,{class:`month-card`},[K(`div`,{class:`month-head`},[K(`div`,null,[K(`small`,null,`MONTHLY VIEW`),K(`h2`,null,`发票节奏`)]),K(`button`,{"aria-label":`更多选项`},`···`)]),K(`div`,{class:`month-total`},[J(`¥423.50 `),K(`span`,null,`本月待报销`)]),K(`div`,{class:`month-chart`,"aria-label":`最近七个月金额示意图`},[K(`div`,{class:`chart-guides`},[K(`i`),K(`i`),K(`i`)]),K(`div`,{class:`month-bars`},[K(`i`,{style:{"--h":`34%`}}),K(`i`,{style:{"--h":`52%`}}),K(`i`,{style:{"--h":`41%`}}),K(`i`,{style:{"--h":`70%`}}),K(`i`,{style:{"--h":`48%`}}),K(`i`,{class:`current`,style:{"--h":`85%`}}),K(`i`,{style:{"--h":`22%`}})])]),K(`div`,{class:`month-labels`},[K(`span`,null,`12月`),K(`span`,null,`1月`),K(`span`,null,`2月`),K(`span`,null,`3月`),K(`span`,null,`4月`),K(`span`,null,`5月`),K(`span`,null,`6月`)]),K(`div`,{class:`month-legend`},[K(`i`),J(` 发票金额 · 示意 `),K(`span`,null,`近 7 个月`)])]),K(`article`,{class:`organize-tip`},[K(`span`,{class:`tip-icon`},`✳`),K(`div`,null,[K(`small`,null,`整理小贴士`),K(`b`,null,`先归类，再报销`),K(`p`,null,`按用途整理发票，之后查找和汇总会更轻松。`),K(`button`,{id:`organizeTip`},`去整理 →`)]),K(`i`,{class:`tip-mark`},`01`)]),K(`p`,{class:`demo-disclaimer`},`ⓘ 演示模式 发票金额图表仅用于交互展示；查验结果不代表真实税务核验。`)])])],-1),t[2]||=Xi(` <section class="marketing page-view" id="home"><div class="hero"><div class="hero-copy"><div class="eyebrow">SMART INVOICE ASSISTANT</div><h1><em>整理发票用</em>水果票票<br><em>智能高效</em>更轻松</h1><p>在本地演示发票字段校对、文件夹整理与报销归档；不会连接真实邮箱或税务查验服务。</p><button class="primary" data-back>开始使用</button></div><div class="hero-visual"><div class="fruit">🍊</div><div class="receipt">电子发票<hr>开票日期：2026-05-05<hr>价税合计 ¥295.00</div><span>✦</span></div></div><div class="feature-strip"><b>字段校对</b><span>上传流程使用演示字段，可手动核对后保存</span><b>轻松整理</b><span>搜索、分类、文件夹和批量工具</span><b>安全收纳</b><span>演示数据保存在当前浏览器</span></div></section> <section class="simple-page page-view" id="mail"><div class="eyebrow">INVOICE MAILBOX</div><h1>收票邮箱</h1><p>集中查看邮箱导入的发票附件。</p><div class="placeholder-card"><div class="big-icon">✉</div><h2>连接你的收票邮箱</h2><p>原型演示：点击连接后显示授权确认，不会连接真实邮箱。</p><button class="primary" id="connectMail">连接邮箱</button></div><button class="back-btn" data-back>← 返回发票列表</button></section> `,5),t[3]||=K(`section`,{class:`simple-page page-view verification-page`,id:`verify`},[K(`header`,{class:`verification-header`},[K(`h1`,null,`发票信息`),K(`div`,{class:`verification-quota`},[J(`本地演示 `),K(`span`,null,`可用模拟次数：不限`)])]),J(),K(`nav`,{class:`verification-actions`,"aria-label":`查验相关操作`},[K(`button`,{type:`button`,class:`scan-action`,id:`scanInvoice`},[K(`svg`,{viewBox:`0 0 24 24`,"aria-hidden":`true`},[K(`path`,{d:`M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M7 12h10`})]),J(`扫码查验`)]),J(),K(`button`,{type:`button`,"data-scroll-to":`verify-notes`},[K(`svg`,{viewBox:`0 0 24 24`,"aria-hidden":`true`},[K(`path`,{d:`M5 4h14v16H5zM9 8h6M9 12h6M9 16h4`})]),J(`发票查验说明`)]),J(),K(`button`,{type:`button`,"data-scroll-to":`verify-results`},[K(`svg`,{viewBox:`0 0 24 24`,"aria-hidden":`true`},[K(`circle`,{cx:`12`,cy:`12`,r:`9`}),K(`path`,{d:`M12 7v5l3 2`})]),J(`查验结果说明`)])]),J(),K(`aside`,{class:`verification-info`,id:`verify-notes`},[K(`p`,null,`本地演示界面，不连接税务机关或电子发票服务平台。以下查验范围和次数为参考说明，具体以官方平台当前规则为准。`),J(),K(`ul`,null,[K(`li`,null,`支持增值税专用发票、增值税普通发票（折叠票）、增值税普通发票（卷票）、增值税电子普通发票（含收费公路通行费增值税电子普通发票）、机动车销售统一发票、二手车销售统一发票、铁路电子客票、航空运输电子客票行程单等类型。`),K(`li`,null,`参考说明：当日开具发票当日可查询。`),K(`li`,null,`参考说明：每份发票每日最多可查询 5 次。`),K(`li`,null,`参考说明：可查询近 5 年内开具的发票。`)])]),J(),K(`form`,{class:`verification-form`,id:`verificationForm`,novalidate:``},[K(`label`,{class:`verification-field required`,for:`verifyNumber`},[J(`发票号码`),K(`input`,{id:`verifyNumber`,name:`invoiceNumber`,inputmode:`numeric`,maxlength:`30`,autocomplete:`off`,placeholder:`发票右上角的数字`,required:``})]),J(),K(`label`,{class:`verification-field`,for:`verifyCode`},[J(`发票代码 `),K(`span`,{class:`field-hint`,title:`全电票可不填写`,"aria-label":`全电票可不填写`},`ⓘ`),K(`input`,{id:`verifyCode`,name:`invoiceCode`,inputmode:`numeric`,maxlength:`20`,autocomplete:`off`,placeholder:`发票右上角的数字，全电票可不填`})]),J(),K(`label`,{class:`verification-field required`,for:`verifyDate`},[J(`开票日期`),K(`input`,{id:`verifyDate`,name:`invoiceDate`,inputmode:`numeric`,maxlength:`8`,autocomplete:`off`,placeholder:`YYYYMMDD，例如 20241001`,required:``})]),J(),K(`label`,{class:`verification-field`,for:`verifyAmount`},[J(`开具金额 `),K(`span`,{class:`field-hint`,title:`按发票票面填写`,"aria-label":`按发票票面填写`},`ⓘ`),K(`input`,{id:`verifyAmount`,name:`amount`,inputmode:`decimal`,autocomplete:`off`,placeholder:`总金额（不输入 ¥ 等符号）`})]),J(),K(`label`,{class:`verification-field`,for:`verifyCodeTail`},[J(`检验码（后 6 位） `),K(`span`,{class:`field-hint`,title:`部分发票类型需要填写`,"aria-label":`部分发票类型需要填写`},`ⓘ`),K(`input`,{id:`verifyCodeTail`,name:`checkCode`,inputmode:`numeric`,maxlength:`6`,autocomplete:`off`,placeholder:`请输入检验码后 6 位或 5 位`})]),J(),K(`div`,{class:`verification-form-actions`},[K(`button`,{type:`button`,class:`verification-submit`,id:`verifyBtn`},[K(`svg`,{viewBox:`0 0 24 24`,"aria-hidden":`true`},[K(`path`,{d:`M12 3 20 6v5c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z`}),K(`path`,{d:`m8.5 12 2.3 2.3 4.7-5`})]),J(`查验`)]),K(`button`,{type:`reset`,class:`verification-reset`,id:`verifyReset`},`重置`)])]),J(),K(`div`,{class:`verification-result-note`,id:`verifyResult`,role:`status`,"aria-live":`polite`},`填写发票号码和开票日期，可查看本地模拟交互结果。`),J(),K(`section`,{class:`verification-result-guide`,id:`verify-results`},[K(`h2`,null,`查验结果说明`),K(`div`,{class:`result-states`,"aria-label":`模拟查验状态示例`},[K(`article`,{class:`result-card normal`},[K(`svg`,{viewBox:`0 0 48 48`,"aria-hidden":`true`},[K(`path`,{d:`M24 4 40 10v11c0 11-6.5 18.5-16 23C14.5 39.5 8 32 8 21V10z`}),K(`path`,{d:`m16 23 5.5 5.5L32 17`})]),K(`h3`,null,`模拟结果：信息一致`),K(`p`,null,`演示状态，不代表真实查验`)]),J(),K(`article`,{class:`result-card risk`},[K(`svg`,{viewBox:`0 0 48 48`,"aria-hidden":`true`},[K(`path`,{d:`M24 5 45 42H3z`}),K(`path`,{d:`M24 17v12m0 6v.5`})]),K(`h3`,null,`模拟结果：信息不一致`),K(`p`,null,`演示状态，不代表真实查验`)]),J(),K(`article`,{class:`result-card pending`},[K(`svg`,{viewBox:`0 0 48 48`,"aria-hidden":`true`},[K(`path`,{d:`M24 5 45 42H3z`}),K(`path`,{d:`M24 17v12m0 6v.5`})]),K(`h3`,null,`未完成模拟查验`),K(`p`,null,`请求未完成，无法给出模拟结果`)])]),K(`ul`,{class:`verify-notes`},[K(`li`,null,`本原型不会查询或判断发票真伪，不会将模拟状态标为“查验通过”。`),K(`li`,null,`真实业务请通过税务机关认可渠道核验；对结果有疑问请核对发票原件。`)])]),J(),K(`button`,{class:`back-btn`,"data-back":``},`← 返回发票列表`)],-1),t[4]||=Xi(` <section class="simple-page page-view reimbursement-screen" id="reimburse"><div class="reimburse-wrap"><div class="reimburse-heading"><div><div class="reimburse-eyebrow"><i></i> REIMBURSEMENT WORKSPACE / 本地演示</div><h1>报销单管理</h1><p>把发票整理成清晰的报销记录，随时回看关联明细。</p></div><span class="reimburse-local-badge"><i></i> 本地归档</span></div><section class="reimburse-hero"><div class="reimburse-hero-copy"><div class="reimburse-kicker"><i></i> CLAIMS &amp; ARCHIVE <span>·</span> LOCAL DEMO</div><h2>从一张发票，<br><em>到一份完整报销。</em></h2><p>选中待报销发票，创建报销单；已关联的发票会自动更新状态。</p><button class="reimburse-hero-button" id="selectPendingInvoices">选择待报销发票 <b>↗</b></button><small>演示数据保存在当前浏览器</small></div><div class="reimburse-visual" aria-hidden="true"><div class="claim-orbit orbit-x"></div><div class="claim-orbit orbit-y"></div><div class="claim-flow flow-one"></div><div class="claim-flow flow-two"></div><div class="claim-doc doc-one"><small>电子发票</small><b>¥295.00</b><i></i><i></i></div><div class="claim-doc doc-two"><small>电子发票</small><b>¥128.50</b><i></i><i></i></div><div class="claim-archive"><span>✓</span><b>报销单</b><small>已归档</small></div><div class="claim-check">✓ 关联完成</div><i class="claim-spark">✳</i></div><div class="reimburse-hero-foot"><span><b id="heroPendingCount">02</b> 张发票待处理</span><i></i><span>关联后，发票状态会自动更新</span><span>每张发票仅关联一次 ↗</span></div></section><div class="reimburse-stats"><article><small>报销单总数</small><strong id="reimburseClaimTotal">00</strong><span>份本地演示记录</span><i class="stat-icon green">▤</i></article><article><small>待报销发票</small><strong id="reimbursePendingTotal">02</strong><span>张尚未关联报销单</span><i class="stat-icon orange">◷</i></article><article><small>已关联发票</small><strong id="reimburseLinkedTotal">00</strong><span>张已进入报销归档</span><i class="stat-icon blue">✓</i></article><article class="reimburse-total-stat"><small>待报销金额</small><strong id="reimburseAmount">¥423.50</strong><span>根据当前演示数据汇总</span><i class="stat-icon dark">¥</i></article></div><div class="reimburse-layout"><section class="reimburse-main-panel"><div class="reimburse-panel-head"><div><small>YOUR CLAIMS</small><h2>报销单记录 <span id="reimburseRecordBadge">0</span></h2></div><button class="reimburse-select-link" id="selectPendingInvoices2">＋ 从待报销发票创建</button></div><div class="reimburse-create"><div class="create-step">01</div><div class="create-fields"><label for="reimburseName">报销单名称</label><input id="reimburseName" maxlength="100" aria-label="报销单名称" placeholder="例如：五月差旅报销"><small>先在发票列表勾选待报销发票，再创建报销单。</small></div><button class="primary" id="makeReimburse">创建报销单 <span>↗</span></button></div><div id="reimburseOutput"></div></section><aside class="reimburse-side"><article class="claim-guide"><div class="guide-icon">✳</div><small>简单三步</small><h2>报销整理流程</h2><div class="guide-step"><i>1</i><span><b>选择发票</b><small>在列表勾选待报销发票</small></span></div><div class="guide-step"><i>2</i><span><b>创建报销单</b><small>填写名称，建立本地记录</small></span></div><div class="guide-step"><i>3</i><span><b>查看归档</b><small>回看报销单和发票明细</small></span></div><p>已关联发票不能重复移动或创建报销单。</p></article><article class="claim-demo-note"><span>i</span><p><b>本地演示说明</b> 报销单和关联状态只保存在当前浏览器，不会提交到财务系统。</p></article></aside></div><button class="back-btn" data-back>← 返回发票列表</button></div></section> <section class="simple-page page-view" id="trash"><div class="eyebrow">RECYCLE BIN</div><h1>回收站</h1><p>已删除的演示发票可在此恢复或永久移除。</p><div id="trashList"></div><button class="back-btn" data-back>← 返回发票列表</button></section> <section class="simple-page page-view" id="imports"><div class="eyebrow">IMPORT HISTORY</div><h1>导入记录</h1><p>查看本次演示中的文件上传和识别结果。</p><div id="historyList" class="placeholder-card"></div><button class="back-btn" data-back>← 返回发票列表</button></section>`,6),t[5]||=K(`section`,{class:`simple-page page-view shared-invoices-page`,id:`projectShare`},[K(`div`,{class:`shared-invoices-head`},[K(`div`,null,[K(`div`,{class:`shared-invoices-eyebrow`},`SHARED INVOICES / ALL USERS`),K(`h1`,null,`共享发票`),K(`p`,null,`上传到平台的发票会在这里向所有登录用户展示。`)]),K(`button`,{class:`shared-refresh`,id:`sharedInvoiceRefresh`,type:`button`},`刷新列表`)]),K(`div`,{class:`shared-invoices-layout`},[K(`section`,{class:`shared-list-panel`,"aria-label":`共享发票列表`},[K(`div`,{class:`shared-panel-heading`},[K(`h2`,null,`全部发票`),K(`span`,{id:`sharedInvoiceCount`},`0`)]),K(`div`,{class:`shared-invoice-list`,id:`sharedInvoiceList`,"aria-live":`polite`}),K(`div`,{class:`shared-empty`,id:`sharedInvoiceEmpty`},`暂时还没有共享发票`),K(`div`,{class:`shared-error`,id:`sharedInvoiceError`,role:`status`,hidden:``})]),K(`section`,{class:`shared-detail-panel`,"aria-label":`发票详情`},[K(`div`,{class:`shared-detail-empty`,id:`sharedInvoicePrompt`},`从左侧选择一张发票查看详情`),K(`div`,{class:`shared-detail-content`,id:`sharedInvoiceContent`,hidden:``},[K(`div`,{class:`shared-detail-heading`},[K(`div`,null,[K(`small`,null,`INVOICE DETAILS`),K(`h2`,{id:`sharedInvoiceTitle`})])]),K(`div`,{class:`shared-detail-body`},[K(`div`,{class:`shared-file-preview`,id:`sharedInvoicePreview`}),K(`dl`,{class:`shared-invoice-fields`,id:`sharedInvoiceFields`})]),K(`div`,{class:`shared-upload-meta`,id:`sharedInvoiceUploader`})])])])],-1),t[6]||=K(`div`,{class:`modal-backdrop`,id:`modalBackdrop`},[K(`section`,{class:`modal`,role:`dialog`,"aria-modal":`true`,"aria-label":`操作对话框`},[K(`button`,{class:`modal-close`,id:`modalClose`},`×`),K(`div`,{id:`modalContent`})])],-1),t[7]||=K(`div`,{class:`toast`,id:`toast`,role:`status`,"aria-live":`polite`},null,-1),t[8]||=K(`input`,{id:`fileInput`,type:`file`,accept:`image/jpeg,image/png,image/webp,image/bmp,.jpg,.jpeg`,multiple:``,hidden:``},null,-1)],64))}}),Uc=Ec({history:rc(`/`),routes:[{path:`/`,name:`login`,component:jc},{path:`/register`,name:`register`,component:Ic},{path:`/index`,name:`workspace`,component:Hc},{path:`/:pathMatch(.*)*`,redirect:`/`}]}),Wc=mo(bo);Wc.use(Uc),Wc.mount(`#app`);