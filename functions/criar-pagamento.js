export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const body = await request.json();
    const { valor, nome, cpf, email } = body;

    // 1. Montar o Basic Auth (PublicKey:SecretKey em Base64)
    // O btoa() faz a conversão para Base64 no ambiente da Cloudflare
    const credenciais = `${env.KOALA_PUBLIC_KEY}:${env.KOALA_SECRET_KEY}`;
    const base64Auth = btoa(credenciais); 

    // 2. Fazer a requisição para a Koala
    const respostaKoala = await fetch('https://api.koalapag.com/v1/payment-transaction/create', {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${base64Auth}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        // ⚠️ ATENÇÃO: Você precisa olhar na aba "Criar transação" da doc
        // para ver os nomes EXATOS dos campos (ex: é "amount", "value", "price"?)
        // Abaixo está um exemplo padrão do mercado:
        amount: Math.round(valor * 100), // Convertendo para centavos
        paymentMethod: 'pix', // Ou 'PIX'
        customer: {
          name: nome,
          document: cpf,
          email: email
        }
      })
    });

    const dados = await respostaKoala.json();

    if (!respostaKoala.ok) {
      return new Response(JSON.stringify({ erro: dados.message || 'Erro na Koala' }), { status: 400 });
    }

    // 3. Retornar para o seu site (Confirme na doc o nome exato do campo do QR Code)
    return new Response(JSON.stringify({
      sucesso: true,
      qrcode: dados.qrCode || dados.qr_code, 
      copiaECola: dados.pixCopiaECola || dados.emv || dados.copy_paste 
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });

  } catch (error) {
    return new Response(JSON.stringify({ erro: 'Erro interno no servidor' }), { status: 500 });
  }
}
