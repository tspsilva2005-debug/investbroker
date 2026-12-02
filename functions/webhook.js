export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const body = await request.text();
    const evento = JSON.parse(body);

    // ⚠️ CLIQUE NA DOC EM "Formato dos Webhooks" para ver o JSON exato que eles enviam.
    // Supondo que eles enviem um campo "status" ou "event":
    
    if (evento.status === 'paid' || evento.status === 'approved' || evento.event === 'transaction.paid') {
      
      const idTransacao = evento.id;
      const valorPago = evento.amount / 100;
      
      // 🚨 AQUI ENTRA A LÓGICA DO SEU BANCO DE DADOS (D1, Supabase, Firebase, etc)
      // Exemplo:
      // await env.DB.prepare('UPDATE usuarios SET saldo = saldo + ? WHERE email = ?').bind(valorPago, evento.customer.email).run();
      
      console.log(`Pagamento aprovado: ${idTransacao} no valor de R$ ${valorPago}`);
    }

    return new Response('OK', { status: 200 });

  } catch (error) {
    return new Response('Erro no Webhook', { status: 500 });
  }
}
