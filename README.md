# H&G Expertos School · Matrículas 2027

Página de campaña con editor privado en `/admin`.

## 1. Subir a GitHub
Crea un repositorio **privado** (hay fotos y videos de menores) y sube el contenido de esta carpeta, de modo que `package.json` quede en la raíz. En la web de GitHub puedes arrastrar los archivos y carpetas. No subas `node_modules` ni archivos `.env`.

## 2. Desplegar en Vercel
1. Vercel > Add New > Project > importa el repositorio. Framework: **Other**. No cambies nada más.
2. Deploy.
3. En el proyecto: **Storage > Create > Blob**, con acceso **Public**, y conéctalo al proyecto. Esto crea `BLOB_READ_WRITE_TOKEN`. Si Vercel no la muestra en las variables de entorno, créala con el token del Blob Store.
4. **Settings > Environment Variables**: crea `ADMIN_PASSWORD` con tu contraseña.
5. **Deployments > Redeploy** para que tome las variables.

## 3. Editar
Entra a `https://TU-DOMINIO/admin`, escribe la contraseña, haz clic sobre lo que quieras cambiar y pulsa **Publicar cambios**.

## Importante
- Después de publicar desde el editor, el sitio usa esa versión guardada. Los cambios que hagas luego a `base.html` en GitHub no se verán hasta pulsar **Restaurar original** (que descarta lo editado).
- Cada publicación guarda una copia en la carpeta `backup/` del Blob Store.
- La página ya no se abre completa con doble clic: la portada es `base.html`.
- Para cambiar la contraseña, cambia `ADMIN_PASSWORD` y vuelve a desplegar.
- Si editas `admin/admin.src.js`, regenera `admin/admin.js` con:
  `npx esbuild admin/admin.src.js --bundle --format=esm --minify --outfile=admin/admin.js`

## Antes de pautar
- Confirma que el 301 287 8702 tenga WhatsApp.
- Google Ads: pon tu ID en Ajustes generales y marca `whatsapp_click`, `phone_click` y `form_submit` como conversiones.
- Santo Tomás: la página solo lista 4 sedes. Si hay una allí, agrégala.
- Revisa los textos de Corazón Azul y Faro Azul, y las condiciones del 20%.
- Confirma la autorización de imagen de las familias.
