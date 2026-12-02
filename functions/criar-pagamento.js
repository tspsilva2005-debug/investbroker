export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    // 1. Recebe os dados do frontend
    const body = await request.json();
    
    // 🔍 LOG PARA DEBUG: Vai aparecer no console da Cloudflare
    console.log("Dados recebidos do frontend:", body);

    const { valor, nome, email, cpf, telefone, id_do_usuario } = body;

    // 2. Validação rigorosa
    if (!valor || !nome || !email || !cpf) {
      return new Response(JSON.stringify({ 
        erro: 'Faltam dados obrigatórios. Verifique valor, nome, email e cpf.' 
      }), { 
        status: 400, 
        headers: { 'Content-Type': 'application/json' } 
      });
    }

    // 3. Autenticação
    const credenciais = `${env.KOALA_PUBLIC_KEY}:${env.KOALA_SECRET_KEY}`;
    const base64Auth = btoa(credenciais); 

    // 4. Preparando o Body para a Koala
    const payloadKoala = {
      payment_method: "pix",
      amount: Math.round(valor * 100), 
      postback_url: "https://investbroker.pages.dev/webhook", // ⚠️ COLOQUE SUA URL REAL AQUI
      customer: {
        name: nome,
        email: email,
        document: {
          type: "cpf", 
          number: String(cpf).replace(/\D/g, '') // Garante que vai como string limpa
        },
        phone: telefone ? String(telefone).replace(/\D/g, '') : "11999999999" 
      },
      items: [
        {
          title: "Depósito de Saldo",
          unit_price: Math.round(valor * 100), 
          quantity: 1,
          tangible: false,
          external_ref: id_do_usuario || email 
        }
      ]
    };

    // 🔍 LOG PARA DEBUG: Vai mostrar o JSON exato que estamos enviando para a Koala
    console.log("Enviando para Koala:", JSON.stringify(payloadKoala));

    // 5. Requisição para a Koala
    const respostaKoala = await fetch('https://api.koalapag.com/v1/payment-transaction/create', {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${base64Auth}`,
        'Content-Type': 'application/json',
        'accept': 'application/json'
      },
      body: JSON.stringify(payloadKoala)
    });

    const dados = await respostaKoala.json();

    // 6. Se a Koala recusar, mostra o erro real!
    if (!respostaKoala.ok) {
      console.error('Erro da Koala:', dados);
      return new Response(JSON.stringify({ 
        erro: `Erro Koala: ${dados.message || JSON.stringify(dados)}` 
      }), { 
        status: 400, 
        headers: { 'Content-Type': 'application/json' } 
      });
    }

    // 7. Retorna os dados do PIX
    return new Response(JSON.stringify({
      sucesso: true,
      transaction_id: dados.id || dados.Id,
      qrcode_imagem: dados.qr_code || dados.qrcode || dados.pix_qr_code || dados.emv,
      copia_e_cola: dados.emv || dados.pix_copia_e_cola || dados.qr_code_text
    }), { 
      status: 200, 
      headers: { 'Content-Type': 'application/json' } 
    });

  } catch (error) {
    console.error('Erro interno no Worker:', error);
    return new Response(JSON.stringify({ erro: `Erro no servidor: ${error.message}` }), { 
      status: 500, 
      headers: { 'Content-Type': 'application/json' } 
    });
  }
}
