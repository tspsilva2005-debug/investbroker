export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const body = await request.text();
    const evento = JSON.parse(body);

    // ⚠️ ATENÇÃO: Vá na aba "Formato dos Webhooks" na documentação da Koala
    // e veja como eles avisam que o pagamento foi aprovado.
    // Geralmente é algo como evento.status === 'PAID' ou evento.event === 'transaction.paid'
    
    if (evento.status === 'PAID' || evento.status === 'approved') {
      
      const idTransacao = evento.id || evento.transactionId;
      const valorPago = evento.amount / 100;
      
      // 🚨 AQUI ENTRA A LÓGICA DO SEU BANCO DE DADOS
      // Exemplo:
      // await env.DB.prepare('UPDATE usuarios SET saldo = saldo + ? WHERE id = ?').bind(valorPago, evento.customer.id).run();
      
      console.log(`Pagamento aprovado: ${idTransacao} no valor de R$ ${valorPago}`);
    }

    return new Response('OK', { status: 200 });

  } catch (error) {
    return new Response('Erro no Webhook', { status: 500 });
  }
}
