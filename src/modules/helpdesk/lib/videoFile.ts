/** Formatos de video que se pueden elegir. El servidor convierte todos al mismo MP4 y decide si el contenido es válido. */
const extensions: Readonly<Record<string, string>> = { mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm" };

/** Lo que ofrece el selector: los tipos que admite el servidor y sus extensiones, porque algunos sistemas no informan el tipo. */
export function videoAccept(mediaTypes: readonly string[]) {
  return [...mediaTypes, ...Object.entries(extensions).filter(([, type]) => mediaTypes.includes(type)).map(([name]) => "." + name)].join(",");
}

/** Si el sistema no informó el tipo, se toma de la extensión. Un tipo informado nunca se cambia. */
export function typedVideo(file: File) {
  if (file.type) return file;
  const type = extensions[file.name.split(".").at(-1)?.toLowerCase() ?? ""];
  return type ? new File([file], file.name, { type, lastModified: file.lastModified }) : file;
}
