const progress = document.querySelector('[data-reading-progress]');
const reading = document.querySelector('.command-reading .article-main');
if (progress && reading) {
  const update = () => {
    const {top,height} = reading.getBoundingClientRect();
    const readingLine = innerHeight * .31;
    progress.value = Math.max(0, Math.min(100, (readingLine - top) / Math.max(1,height) * 100));
  };
  addEventListener('scroll',update,{passive:true});
  addEventListener('resize',update);
  let scale=0;
  const controls=[...document.querySelectorAll('[data-font-step]')];
  for(const button of controls)button.addEventListener('click',()=>{
    scale=Math.max(-1,Math.min(2,scale+Number(button.dataset.fontStep)));
    reading.dataset.readingScale=scale;
    controls[0].disabled=scale===-1;
    controls[1].disabled=scale===2;
    update();
  });
  update();
}

const provider = document.querySelector('[data-provider-filter] select');
if(provider) {
  const buttons=[...document.querySelectorAll('[data-provider-pick]')];
  const mark=()=>buttons.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.providerPick===provider.value)));
  provider.addEventListener('change',mark);
  for(const button of buttons)button.addEventListener('click',()=>{
    provider.value=provider.value===button.dataset.providerPick?'all':button.dataset.providerPick;
    provider.dispatchEvent(new Event('change'));
    document.querySelector('#status').scrollIntoView();
  });
}
