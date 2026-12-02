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
      postback_url: "https://fbbed0df.investbrokerr.pages.dev/webhook", // SEU DOMÍNIO AQUI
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

    if (!respostaKoala.ok) {
      return new Response(JSON.stringify({ 
        erro: `Koala: ${dados.message || JSON.stringify(dados)}` 
      }), { status: 400, headers: { 'Content-Type': 'application/json' } });
    }

    return new Response(JSON.stringify({
      sucesso: true,
      copia_e_cola: dados.emv || dados.pix_copia_e_cola || dados.qr_code_text || dados.qr_code
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });

  } catch (error) {
    return new Response(JSON.stringify({ erro: `Servidor: ${error.message}` }), { 
      status: 500, headers: { 'Content-Type': 'application/json' } 
    });
  }
}
