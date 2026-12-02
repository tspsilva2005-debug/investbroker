export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const body = await request.text();
    const evento = JSON.parse(body);

    console.log("Webhook recebido:", evento);

    // Verifica se a Koala confirmou o pagamento
    if (evento.Status === 'PAID') {
      const idTransacao = evento.Id;
      const valorPago = evento.Amount; // Valor em reais
      const idUsuario = evento.ExternalId; // O ID que você mandou no external_ref

      console.log(`PAGO: Transação ${idTransacao} | R$ ${valorPago} | Usuário: ${idUsuario}`);

      // 🚨 AQUI VOCÊ ATUALIZA O SALDO NO SEU BANCO DE DADOS
      // Exemplo: await env.DB.prepare('UPDATE usuarios SET saldo = saldo + ? WHERE id = ?').bind(valorPago, idUsuario).run();
    }

    return new Response('OK', { status: 200 });

  } catch (error) {
    console.error('Erro no Webhook:', error);
    return new Response('Erro no Webhook', { status: 500 });
  }
}
