# Archivo familiar

Álbum privado. Una persona invitada entra, sube fotos JPEG, PNG o WEBP y las mira con el resto de la familia. El archivo original se guarda tal cual: no se recorta ni se vuelve a comprimir.

No hay alta pública. La primera cuenta de administración se crea en Supabase, a mano. Las demás salen por invitación desde Familia.

## Claves

Copia `.env.example` a `.env.local` y rellena los tres valores con los de tu proyecto. No hay claves de ejemplo que valgan: si faltan, la aplicación no inventa ninguna y enseña una pantalla de preparación.

- `NEXT_PUBLIC_SUPABASE_URL` — dirección del proyecto, `https://xxxx.supabase.co`. En el panel, la «API URL» termina en `/rest/v1/`: ese final no vale. La aplicación lo quita, pero la entrada correcta es la del proyecto.
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — clave anónima. Viaja en el navegador; la base decide qué puede hacer.
- `SUPABASE_SERVICE_ROLE_KEY` — clave de servicio. Solo vive en el servidor, para invitar y cerrar cuentas. No la pongas en Git ni en una variable que empiece por `NEXT_PUBLIC_`.

`NEXT_PUBLIC_SITE_URL` es opcional. En local puede ser `http://localhost:3000`.

Si cambias `.env.local`, vuelve a arrancar `npm run dev`. Si construyes para servirla (`npm run build`), las claves `NEXT_PUBLIC_` tienen que estar antes de esa construcción.

## Qué hay que crear en Supabase

1. **Un proyecto** nuevo, solo para este archivo.

2. **Authentication → Sign In / Providers → Email.** El correo queda activado. Desactiva **Allow new users to sign up**: así no existe el alta pública. La invitación usa la clave de servicio y sí puede crear la cuenta.

3. **Authentication → URL configuration.**
   - Site URL: `http://localhost:3000`
   - Redirect URLs: `http://localhost:3000/auth/callback`

   Ese callback es la puerta de la invitación y del enlace de un solo uso.

4. **Plantilla del correo de invitación.** En Authentication → Emails → Invite user, el enlace tiene que traer la huella del token, porque la invitación se abre en otro navegador:

   ```html
   <a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=invite">Aceptar la invitación</a>
   ```

   Conviene lo mismo en Magic Link, con `type=magiclink`, para que el enlace sirva aunque se abra en otro dispositivo:

   ```html
   <a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=magiclink">Entrar en el archivo</a>
   ```

5. **SQL.** En el SQL Editor, pega y ejecuta **una sola vez** `supabase/migrations/20261201120000_fase_1_album.sql`.

   Crea `miembros`, `fotos`, las reglas de acceso y el armario privado `fotos` (sin URL pública, hasta 30 MB, solo JPEG, PNG y WEBP). No crea fichas, recuadros ni parentesco.

   Para poder nombrar quién sale, ejecuta después, también una sola vez, `supabase/migrations/20261202120000_identificacion.sql`. Crea personas, marcas y opiniones.

   Para anotar padres, hijos y parejas, ejecuta después, también una sola vez, `supabase/migrations/20261202140000_parentesco.sql`. Los hermanos se calculan. El árbol se dibuja con esas filas, sin otro SQL.

   Para poder borrar una ficha entera, ejecuta después, también una sola vez, `supabase/migrations/20261208170000_borrar_persona.sql`. Quita la persona, sus parentescos y las marcas que solo eran suyas. No borra fotos.

   El original no se puede sobrescribir: el armario no tiene permiso de actualización, y la base rechaza cambiar la ruta, las medidas, la huella o quién la subió.

6. **La primera cuenta, a mano**, después del SQL, para que el disparador ya exista.
   - Authentication → Users → Add user. Correo y contraseña. Márcala como confirmada si el panel lo pregunta.
   - Copia el UUID del usuario.
   - En el SQL Editor:

   ```sql
   update public.miembros
   set papel = 'administrador',
       nombre_visible = 'Asier'
   where id = 'pega-el-uuid';
   ```

   Si no hay fila (el usuario se creó antes del SQL):

   ```sql
   insert into public.miembros (id, nombre_visible, papel)
   values ('pega-el-uuid', 'Asier', 'administrador');
   ```

   Para cerrar una cuenta más adelante usa la pantalla Familia. No borres el usuario en Authentication si ya hay fotos suyas: su nombre tiene que seguir en el álbum.

7. **Correo.** Sin un SMTP propio, Supabase envía pocos correos de prueba. Si la invitación no llega, mira Authentication → Users. En desarrollo el enlace a veces aparece en los registros del proyecto.

## Arranque

```bash
npm install
npm run dev
```

Abre http://localhost:3000, entra con la cuenta de administración e invita a un pariente desde Familia.

`npm run build` comprueba que el proyecto compila. Sin `.env.local` también tiene que compilar: las pantallas dicen que falta Supabase, en lugar de romperse.

## Vercel

En el proyecto de Vercel, antes de Deploy, Settings → Environment Variables tiene que llevar estas tres. Son las mismas del proyecto de Supabase. No subas `.env.local`.

- `NEXT_PUBLIC_SUPABASE_URL` — `https://xxxx.supabase.co`, sin `/rest/v1` al final. Si se pega la API URL del panel, el acceso llama a una ruta que no existe y la entrada responde que no se ha podido entrar.
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` — solo en el servidor. No la marques como pública ni la pongas en una variable `NEXT_PUBLIC_`.

Esas variables `NEXT_PUBLIC_` quedan escritas en el sitio al construir. Si las cambias, hay que volver a desplegar: Deployments → el último → Redeploy.

Cuando Vercel enseñe la dirección del sitio, en Supabase → Authentication → URL configuration hay que añadirla: esa dirección como Site URL, y `https://esa-direccion/auth/callback` en Redirect URLs. Hasta entonces la invitación y el enlace de un solo uso siguen mirando a localhost.

En Vercel deja `NEXT_PUBLIC_SITE_URL` vacía. Si se queda en `http://localhost:3000`, los correos apuntan al ordenador.

## Qué guarda una foto

Ruta del original, nombre, tipo, peso, ancho y alto de la foto tal como se ve en vertical, giro que indicó la cámara (dato, no una edición), fecha incompleta si se conoce, lugar, título, descripción, huella SHA-256 del contenido, quién la subió y quién tocó el pie por última vez.

Si la misma huella ya existe, la subida avisa y deja decidir. No bloquea: pueden ser dos escaneos de la misma copia en papel.

Para ver la foto se pide un enlace temporal de diez minutos. No hay direcciones públicas permanentes.

## Qué queda fuera

Álbumes y copias de vista previa. El árbol ya se dibuja en Árbol, con los padres y las parejas. Los hermanos salen en el dibujo y no se guardan. Las personas y las marcas de la foto también: un nombre para toda la foto, o un punto por persona.
