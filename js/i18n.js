export let lang=localStorage.getItem('mybus-language')||'en';
let dict={};
export async function initI18n(){const res=await fetch(`./js/i18n/${lang}.json`);dict=await res.json();document.documentElement.lang=lang;document.documentElement.classList.toggle('kannada',lang==='kn');document.documentElement.dataset.size=localStorage.getItem('mybus-size')||'normal';document.documentElement.classList.toggle('high-contrast',localStorage.getItem('mybus-contrast')==='on')}
export function t(key){return dict[key]||key}
export function switchLang(value){localStorage.setItem('mybus-language',value);location.reload()}
export function setSize(value){localStorage.setItem('mybus-size',value);document.documentElement.dataset.size=value}
export function setContrast(value){localStorage.setItem('mybus-contrast',value?'on':'off');document.documentElement.classList.toggle('high-contrast',value)}
