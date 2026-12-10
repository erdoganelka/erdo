const original = {
  credit:'Erdogan Ozdemir',
  license:'First-party editorial illustration',
  mediaType:'editorial-illustration'
};
const visuals = {
  'source-8e6b1c07d0ac437b': {
    imageUrl:'/portal/command-mazda.webp',thumbnail:'/portal/command-mazda-small.webp',width:1360,thumbnailWidth:680,mediaType:'photo',
    altText:{tr:'2023 Nagoya Mobility Show’da Mazda Iconic SP konsept otomobili',en:'Mazda Iconic SP concept car at the 2023 Nagoya Mobility Show'},
    credit:'TTTNIS / Wikimedia Commons',sourceUrl:'https://commons.wikimedia.org/wiki/File:Mazda_Iconic_SP.jpg',
    license:'CC0 1.0',licenseUrl:'https://creativecommons.org/publicdomain/zero/1.0/'
  },
  'source-7421282d21c4bc20': {
    ...original, imageUrl:'/portal/experience-fiber.webp', thumbnail:'/portal/experience-fiber-small.webp',
    width:1040, altText:{tr:'İki ağ düğümü arasındaki optik bağlantının 3B illüstrasyonu',en:'3D illustration of optical links between two network nodes'}
  }
};
visuals['source-ea35b30b4cf06622']={
  ...original,imageUrl:'/portal/command-audit.svg',
  altText:{tr:'Dijital denetim yüzeyi ve işaretli inceleme noktaları',en:'An illustrated audit surface with highlighted inspection points'}
};

export const experienceAssets = [
  '/portal/experience-vehicle.svg',
  ...Object.values(visuals).flatMap(image=>[image.imageUrl, image.thumbnail].filter(Boolean))
];

export function experienceVisual(story) {
  return Object.hasOwn(visuals,story.slug) ? visuals[story.slug] : null;
}
