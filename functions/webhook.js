export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    // Pega o corpo da requisição enviada pela Koala
    const body = await request.text();
    const evento = JSON.parse(body);

    // A Koala envia o status com letra maiúscula no campo "Status"
    if (evento.Status === 'PAID') {
      
      const idTransacao = evento.Id; // ID único da transação
      const valorPago = evento.Amount; // Já vem em reais (ex: 100 = R$ 100,00)
      
      // ⚠️ IMPORTANTE: Como a Koala NÃO envia o e-mail ou ID do usuário no webhook,
      // você precisa usar o campo "ExternalId" para saber quem pagou.
      // Na hora de criar o Pix no outro arquivo, você enviou o "external_ref" dentro de "items".
      // É esse valor que voltará aqui como "ExternalId".
      const idUsuarioNoSeuSistema = evento.ExternalId; 

      console.log(`Pagamento aprovado: ${idTransacao} - R$ ${valorPago} - Ref: ${idUsuarioNoSeuSistema}`);

      // 🚨 AQUI ENTRA A LÓGICA DO SEU BANCO DE DADOS (D1, Supabase, etc)
      // Exemplo de como você liberaria o saldo:
      // await env.DB.prepare('UPDATE usuarios SET saldo = saldo + ? WHERE id = ?')
      //   .bind(valorPago, idUsuarioNoSeuSistema)
      //   .run();
      
    } else {
      // Se não for pago (ex: REFUNDED, REFUSED, EXPIRED), você pode querer registrar no log
      console.log(`Transação ${evento.Id} atualizada para: ${evento.Status}`);
    }

    // Retorne 200 OK para a Koala saber que recebeu o aviso
    return new Response('OK', { status: 200 });

  } catch (error) {
    console.error('Erro no Webhook:', error);
    return new Response('Erro no Webhook', { status: 500 });
  }
}
