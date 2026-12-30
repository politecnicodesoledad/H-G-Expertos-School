const ENLACE = '<link rel="stylesheet" href="/assets/css/movil.css?v=2">';

// Agrega los estilos de celular a la página, incluso a versiones publicadas antes.
export function conEstilos(html) {
  if (!html || html.includes('/assets/css/movil.css')) return html;
  return html.replace('</head>', () => ENLACE + '</head>');
}
