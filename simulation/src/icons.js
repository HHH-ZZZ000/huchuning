const paths={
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
 play:'M7 4l12 8-12 8z',pause:'M8 5v14M16 5v14'
};
export const icon=name=>'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[name]+'"/></svg>';
for(const el of document.querySelectorAll('[data-icon]')){
  el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon));
  if(el.ariaLabel)el.title=el.ariaLabel;
}
