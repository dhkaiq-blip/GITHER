'use strict';
function icon(name,size=20){
  const paths={
    home:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    users:'M15.5 21v-2a5 5 0 0 0-5-5h-4A4.5 4.5 0 0 0 2 18.5V21M12.5 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M16 3.4a4 4 0 0 1 0 7.4M18 14a5 5 0 0 1 4 5v2',
    wifi:'M2 8a16 16 0 0 1 20 0M5 12a11 11 0 0 1 14 0M8.5 15.5a5.5 5.5 0 0 1 7 0M12 19h.01',
    ledger:'M5 22V3l3 2 4-2 4 2 3-2v19l-3-2-4 2-4-2zM9 10h6M9 14h4',
    wallet:'M20 8V6a2 2 0 0 0-2-2H5a3 3 0 0 0 0 6h16v10H5a3 3 0 0 1-3-3V7M21 13h-5a2 2 0 0 0 0 4h5',
    trend:'M3 18l7-7 4 4 7-9M14 6h7v7',
    clock:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0M12 6v6l4 2',
    calendar:'M3 6q0-2 2-2h14q2 0 2 2v13q0 2-2 2H5q-2 0-2-2zM7 2v5M17 2v5M3 10h18M8 14h2M14 14h2M8 17h2',
    search:'M17.5 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
    bell:'M4 17c0-2 2-3 2-7a6 6 0 0 1 12 0c0 4 2 5 2 7zM10 20q2 3 4 0M12 2v2',
    close:'M6 6l12 12M6 18 18 6',plus:'M12 5v14M5 12h14',
    add:'M14 20a5 5 0 0 0-5-5H6a5 5 0 0 0-5 5M12 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M19 8v8M15 12h8',
    server:'M3 3h18v7H3zM3 14h18v7H3zM7 6.5h.1M7 17.5h.1M16 6.5h2M16 17.5h2',
    sync:'M3 10a9 9 0 0 1 16-4l2 3M21 3v6h-6M21 14a9 9 0 0 1-16 4l-2-3M3 21v-6h6',
    download:'M12 3v12m-5-5 5 5 5-5M3 16v4h18v-4',
    box:'M12 2 3 7v10l9 5 9-5V7zM12 22V12L3 7m9 5 9-5M7.5 4.5l9 5',
    more:'M5 12h.1M12 12h.1M19 12h.1',
    bars:'M4 21V10M12 21V3M20 21v-7',
    menu:'M3 6h18M3 12h18M3 18h18',check:'M4 12l5 5L20 6',
    print:'M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6z',
    logout:'M10 4H4v16h6M9 12h12m-5-5 5 5-5 5',
    chat:'M5 18a9 9 0 1 1 3 2l-5 1zM8 11h8M8 15h5',
    phone:'M6 2h12v20H6zM11 18h2', desktop:'M2 4h20v13H2zM8 21h8m-4 0v-4',
    down:'M6 9l6 6 6-6',lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3',
    money:'M2 5h20v14H2zM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M6 12h.1M18 12h.1',
    pin:'M12 22S4 14 4 10a8 8 0 1 1 16 0c0 4-8 12-8 12M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0'
  };
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${name==='more'?4:1.8}" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]||paths.home}"/></svg>`;
}
