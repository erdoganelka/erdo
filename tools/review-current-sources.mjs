const warframe = {
  id:'review-gaming',slug:'review-gaming',origin:'local-review',category:'gaming',editorialLabel:'confirmed',topicScore:88,
  sourceName:'Gamer.com.tr',
  sourceUrl:'https://www.gamer.com.tr/haber/warframe-tau-bolumu-yeni-donemi-basliyor',
  sourceHeadline:'Warframe: Tau is set for release December 9',
  publishedAt:'2026-12-04T17:10:00Z',
  references:[
    {name:'Gamer.com.tr',url:'https://www.gamer.com.tr/haber/warframe-tau-bolumu-yeni-donemi-basliyor'},
    {name:'Digital Extremes',url:'https://www.digitalextremes.com/news/november-warframe-devstream-highlights-warframe-tau-set-for-release-december-9'},
    {name:'Warframe',url:'https://www.warframe.com/en/tau'}
  ],
  evidence:'Gamer.com.tr covered the expansion on December 4. Digital Extremes announced that Warframe: Tau is scheduled for December 9, 2026. Warframe’s official expansion page identifies Fornax as a ring city and describes a new Star Chart. The official page says the expansion is coming to all platforms. Fornax is the first of the Tau destinations described. Additional destinations are planned for future updates. Distinguish the announced release from availability today and avoid predictions about performance or reception.'
};

const inputs = [
  ['mobile','rumor','MacRumors','https://www.macrumors.com/2026/12/06/apple-working-on-techwoven-replacement/','2026-12-06T17:49:42Z',
    'Apple reportedly exploring a successor to TechWoven iPhone cases',
    'MacRumors and 9to5Mac published reports on December 6 that Apple is exploring another case material following FineWoven and TechWoven. This concerns accessories only. No confirmed product, composition, iPhone model compatibility, price or launch date is established by the reports.',
    ['9to5Mac','https://9to5mac.com/2026/12/06/techwoven-apple-cases-iphone/']],
  ['ev','reported','Electrek','https://electrek.co/2026/12/06/tesla-spacex-starlink-mini-owner-offer/?extended-comments=1','2026-12-06T17:06:30Z',
    'Tesla owners reportedly receive an offer for a portable Starlink Mini terminal',
    'Electrek and Drive Tesla reported owner emails promoting Starlink Mini in the United States and Canada through December 31, 2026. The reported offer includes the separate portable terminal and an introductory month of Roam. It does not add satellite service to the car itself or change its existing connectivity plan. Other regions were not reported.',
    ['Drive Tesla','https://driveteslacanada.ca/news/tesla-starlink-mini-holiday-roam-offer/']],
  ['ai','confirmed','Qwen model card','https://huggingface.co/Qwen/Qwen4-35B-A3B','2026-12-04',
    'Qwen publishes the Qwen4-35B-A3B model weights',
    'Qwen published Qwen4-35B-A3B on Hugging Face. Its model card lists image and text inputs, mixture-of-experts architecture and Apache 2.0 licensing. The repository supplies Safetensors and includes examples for Transformers and vLLM. It does not establish independent speed, memory usage or quality results.']
];
const candidates = inputs.map(([category,editorialLabel,sourceName,sourceUrl,publishedAt,sourceHeadline,evidence,extra]) => ({
  id:'review-'+category,slug:'review-'+category,origin:'local-review',category,editorialLabel,topicScore:90,
  sourceName,sourceUrl,publishedAt,sourceHeadline,evidence,
  references:[[sourceName,sourceUrl],extra].filter(Boolean).map(([name,url])=>({name,url}))
}));
const sheets = {
  mobile:{
    entities:['Apple','iPhone cases','FineWoven','TechWoven','Mark Gurman'],
    events:[{kind:'reported-development',subject:'possible alternative accessory material',origin:'Bloomberg Power On',amplifiedBy:['MacRumors','9to5Mac']}],
    dates:[{kind:'secondary-coverage',value:'2026-12-06'}],
    limits:['No Apple announcement','No confirmed composition, compatibility, pricing or launch date','Both outlets refer to the same underlying report'],
    observations:[]
  },
  ev:{
    entities:['Tesla','Starlink Mini','Roam','United States','Canada'],
    events:[{kind:'reported-notification',subject:'owner emails',reports:['Electrek','Drive Tesla']},
      {kind:'reported-offer',subject:'portable terminal and introductory Roam month'}],
    dates:[{kind:'coverage',value:'2026-12-06'},{kind:'offer-expiry',value:'2026-12-31'}],
    specifications:['Separate terminal','Not integrated into the vehicle connectivity'],
    limits:['No email distribution date range','No scope beyond the United States and Canada','No pricing-structure impact established'],
    observations:[]
  },
  gaming:{
    entities:['Digital Extremes','Warframe: Tau','Fornax','Star Chart'],
    events:[{kind:'confirmed-scheduled-release',subject:'Warframe: Tau',platforms:'all platforms'}],
    dates:[{kind:'Turkish-coverage',value:'2026-12-04'},{kind:'scheduled-release',value:'2026-12-09'}],
    specifications:['Fornax: ring city, first destination','New Star Chart','Other destinations planned for later updates'],
    limits:['No orbital structure inferred from ring-city description','No performance or reception measurements'],
    observations:[]
  },
  ai:{
    entities:['Qwen','Qwen4-35B-A3B','Hugging Face','Safetensors','Transformers','vLLM'],
    events:[{kind:'model-weights-publication',subject:'Qwen4-35B-A3B'}],
    dates:[{kind:'release',value:'2026-12-04'}],
    specifications:['Image and text inputs','Mixture of experts','Apache 2.0','Safetensors weights; Transformers and vLLM examples'],
    limits:['No encoder or expert-routing implementation details established','No independent performance measurements'],
    observations:[]
  }
};
const excerpts = {
  mobile:['Apple is in the early stages of exploring a replacement for TechWoven'],
  ev:['As a Tesla owner, you can get Starlink Mini for $99 and your first month of Roam service for free'],
  gaming:[],
  ai:[]
};
export const reviewSources = [candidates[0],candidates[1],warframe,candidates[2]]
  .map(item=>({...item,factSheet:sheets[item.category],sourceExcerpts:excerpts[item.category]}));
