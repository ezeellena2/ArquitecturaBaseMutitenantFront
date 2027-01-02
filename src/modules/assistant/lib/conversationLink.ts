/**
 * La conversación de un enlace que llega de afuera de la app (`?conversation=`), como el de una respuesta por WhatsApp. Se abre una
 * vez y sale de la dirección: recargar, volver atrás o elegir otra no la trae de nuevo.
 */
const parameter = "conversation";
const identifier = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/iu;

export function takeLinkedConversation(search: string): { readonly conversationId: string | null; readonly rest: string } {
  const params = new URLSearchParams(search);
  if (!params.has(parameter)) return { conversationId: null, rest: search };
  const values = params.getAll(parameter);
  params.delete(parameter);
  const [id = ""] = values;
  return { conversationId: values.length === 1 && identifier.test(id) ? id : null, rest: params.size ? `?${params}` : "" };
}
