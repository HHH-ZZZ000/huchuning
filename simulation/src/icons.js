const paths={
 cube:'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5',
 person:'M14 4a2 2 0 1 0 4 0 2 2 0 1 0-4 0M5 11l3-4 5 1 3 5h4M13 8l-3 6 5 3v5M10 14l-3 5H3',
 layout:'M3 3h18v18H3zM13 3v9H3m10 0h4m-8 0v9',
 radar:'M19 7a9 9 0 1 1-6-4M17 11a5 5 0 1 1-6-4M12 12 21 3M11 12a1 1 0 1 0 2 0 1 1 0 1 0-2 0',
 chevron:'M5 9l7 7 7-7',
 file:'M5 3h9l5 5v13H5zM14 3v6h5M9 13h6M9 17h4',
 end:'M19 5v14M4 6l6 6-6 6m7-12 6 6-6 6',
 prev:'M5 5v14M18 5 8 12l10 7z',next:'M19 5v14M6 5l10 7-10 7z',
 load:'M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6',
 save:'M12 3v13m-5-5 5 5 5-5M4 16v5h16v-5',
 tune:'M4 6h6m4 0h6M4 12h10m4 0h2M4 18h2m4 0h10M10 4v4m6 2v4m-8 2v4',
 bell:'M5 17h14l-2-4V9a5 5 0 0 0-10 0v4zM10 20h4',
 chip:'M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3M19 9h3m-3 6h3',
 radio:'M13.7 12a1.7 1.7 0 1 1-3.4 0 1.7 1.7 0 1 1 3.4 0M7.6 7a7 7 0 0 0 0 10m8.8-10a7 7 0 0 1 0 10M4.6 4a11 11 0 0 0 0 16M19.4 4a11 11 0 0 1 0 16',
 scan:'M3 8V4h5m8 0h5v4M3 16v4h5m8 0h5v-4M1 12h5l3-5 5 10 3-5h6',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2.2Q12 12.5 12 14m0 3h.01',
 full:'M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5',
 minus:'M5 12h14',plus:'M5 12h14M12 5v14',close:'M5 5l14 14M5 19 19 5',
 layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
 reset:'M3 5v6h6M3 11a9 9 0 1 1 3 8',
 turn:'M4 9a10 5 0 1 0 9-2M10 4l3 3-3 3M12 13v8',
 tag:'M3 4h9l9 9-8 8-10-10zM8 8h.2',
 eye:'M2 12Q12-3 22 12 12 27 2 12M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 open:'M14 3h7v7M20 4l-9 9M10 5H4v15h15v-6',
 mouse:'M5 10a7 7 0 0 1 14 0v4a7 7 0 0 1-14 0zM12 3v7M5 10h14',
 stop:'M6 6h12v12H6z',loop:'M19 7H7a4 4 0 0 0-4 4v2M16 3l4 4-4 4M5 17h12a4 4 0 0 0 4-4v-2M8 13l-4 4 4 4',
 play:'M7 4l12 8-12 8z',pause:'M8 5v14M16 5v14'
};
export const icon=name=>'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[name]+'"/></svg>';
for(const el of document.querySelectorAll('[data-icon]')){
  el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon));
  if(el.ariaLabel)el.title=el.ariaLabel;
}
