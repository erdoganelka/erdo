export const brandFiles = {
  atlassian:'brand-atlassian.svg', cloudflare:'brand-cloudflare.svg', php:'brand-php.svg',
  ubuntu:'brand-ubuntu.svg', veeam:'brand-veeam.svg',
  github:'brand-github-light.svg', proxmox:'brand-proxmox-light.svg'
};
export const brandLinks = {github:'https://github.com/',proxmox:'https://www.proxmox.com/'};
export const darkBrandFiles = {github:'brand-github-dark.svg',proxmox:'brand-proxmox-dark.svg'};
const illustrated = new Set(['microsoft','cisco','fortinet','vmware','veeam','commvault','palo_alto_networks','ubuntu','red_hat','google','apple','cloudflare','github','proxmox']);
export const illustrationFiles = [...illustrated].map(key=>'intel-'+(key==='red_hat'?'redhat':key)+'.svg');
export function vendorArt(key) {
  if(Object.hasOwn(brandFiles,key)) return {file:brandFiles[key],url:brandLinks[key]??null,dark:darkBrandFiles[key]??null,official:true};
  if(illustrated.has(key)) return {file:'intel-'+(key==='red_hat'?'redhat':key)+'.svg',official:false};
  return {file:'security-intel.svg',official:false};
}
