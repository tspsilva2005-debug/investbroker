export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const body = await request.json();
    const { valor, nome, email, cpf, telefone, id_do_usuario } = body;

    if (!valor || !nome || !email || !cpf) {
      return new Response(JSON.stringify({ erro: 'Faltam dados obrigatórios.' }), { 
        status: 400, headers: { 'Content-Type': 'application/json' } 
      });
    }

    const credenciais = `${env.KOALA_PUBLIC_KEY}:${env.KOALA_SECRET_KEY}`;
    const base64Auth = btoa(credenciais); 

    const payloadKoala = {
      payment_method: "pix",
      amount: Math.round(valor * 100), 
      postback_url: "https://fbbed0df.investbrokerr.pages.dev/webhook",
      customer: {
        name: nome,
        email: email,
        document: { type: "cpf", number: String(cpf).replace(/\D/g, '') },
        phone: telefone ? String(telefone).replace(/\D/g, '') : "11999999999"
      },
      items: [{
        title: "Depósito de Saldo",
        unit_price: Math.round(valor * 100),
        quantity: 1,
        tangible: false,
        external_ref: id_do_usuario || email 
      }]
    };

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

    // --- INÍCIO DA DEPURAÇÃO ---
    // Isso vai aparecer no painel do Cloudflare (Workers & Pages -> Seu Projeto -> Logs)
    console.log("========== RESPOSTA DA API KOALA ==========");
    console.log(JSON.stringify(dados, null, 2));
    console.log("===========================================");
    // --- FIM DA DEPURAÇÃO ---

    if (!respostaKoala.ok) {
      return new Response(JSON.stringify({ 
        erro: `Koala: ${dados.message || JSON.stringify(dados)}` 
      }), { status: 400, headers: { 'Content-Type': 'application/json' } });
    }

    // Tenta buscar o código PIX em todos os lugares possíveis
    // Baseado no padrão comum de gateways de pagamento:
    let codigoPix = 
      dados.emv || 
      dados.pix_copia_e_cola || 
      dados.qr_code_text || 
      dados.qr_code || 
      (dados.pix && (dados.pix.emv || dados.pix.code || dados.pix.qr_code || dados.pix.payload)) || 
      (dados.data && (dados.data.emv || dados.data.qr_code || dados.data.payload)) ||
      (dados.transaction && (dados.transaction.pix_code || dados.transaction.qr_code));

    // Se ainda não encontrou, tenta pegar o primeiro campo que pareça ser um código PIX (começa com 000201)
    if (!codigoPix) {
      const valores = Object.values(dados);
      for (const val of valores) {
        if (typeof val === 'string' && val.startsWith('000201')) {
          codigoPix = val;
          break;
        }
      }
    }

    if (!codigoPix) {
       return new Response(JSON.stringify({ 
        erro: "O gateway gerou a transação, mas o formato do código PIX não foi reconhecido pelo sistema. Verifique os logs." 
      }), { status: 500, headers: { 'Content-Type': 'application/json' } });
    }

    return new Response(JSON.stringify({
      sucesso: true,
      copia_e_cola: codigoPix
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });

  } catch (error) {
    return new Response(JSON.stringify({ erro: `Servidor: ${error.message}` }), { 
      status: 500, headers: { 'Content-Type': 'application/json' } 
    });
  }
}
