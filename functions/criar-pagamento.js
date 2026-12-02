export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const body = await request.json();
    const { valor, nome, email, cpf, telefone } = body;

    // 1. Autenticação Basic Auth
    const credenciais = `${env.KOALA_PUBLIC_KEY}:${env.KOALA_SECRET_KEY}`;
    const base64Auth = btoa(credenciais); 

    // 2. Requisição para a Koala
    const respostaKoala = await fetch('https://api.koalapag.com/v1/payment-transaction/create', {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${base64Auth}`,
        'Content-Type': 'application/json',
        'accept': 'application/json'
      },
      body: JSON.stringify({
        payment_method: "pix",
        amount: Math.round(valor * 100), // A Koala usa centavos. Ex: R$ 10,00 = 1000
        postback_url: "https://SEU_DOMINIO.com/webhook", // <--- COLOQUE SEU DOMÍNIO AQUI
        customer: {
          name: nome,
          email: email,
          document: {
            type: "cpf", // ou "cnpj"
            number: cpf.replace(/\D/g, '') // Remove pontos e traços do CPF
          },
          phone: telefone.replace(/\D/g, '') // Remove parênteses e traços
        },
        items: [
          {
            title: "Depósito de Saldo", // Nome do que o cliente está comprando
            unit_price: Math.round(valor * 100), // Valor unitário em centavos
            quantity: 1,
            tangible: false,
            external_ref: `dep_${Date.now()}` // Uma referência única (pode ser o ID do usuário)
          }
        ]
      })
    });

    const dados = await respostaKoala.json();

    if (!respostaKoala.ok) {
      return new Response(JSON.stringify({ erro: dados.message || 'Erro na Koala' }), { status: 400 });
    }

    // 3. Retornar para o seu site
    // ATENÇÃO: Clique na aba "Criar transação" na doc e veja o "Exemplo de Resposta" 
    // para confirmar se o nome do campo do QR Code é "qr_code", "pix_qr_code" ou "emv".
    return new Response(JSON.stringify({
      sucesso: true,
      qrcode: dados.qr_code || dados.qrcode || dados.pix_qr_code, 
      copiaECola: dados.emv || dados.pix_copia_e_cola 
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });

  } catch (error) {
    return new Response(JSON.stringify({ erro: 'Erro interno no servidor' }), { status: 500 });
  }
}
