export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    // 1. Recebe os dados do seu frontend (site)
    const body = await request.json();
    const { valor, nome, email, cpf, telefone, id_do_usuario } = body;

    // Validação básica para não enviar dados vazios para a Koala
    if (!valor || !nome || !email || !cpf) {
      return new Response(JSON.stringify({ erro: 'Faltam dados obrigatórios (valor, nome, email, cpf).' }), { 
        status: 400, 
        headers: { 'Content-Type': 'application/json' } 
      });
    }

    // 2. Prepara a Autenticação Basic Auth (PublicKey:SecretKey em Base64)
    const credenciais = `${env.KOALA_PUBLIC_KEY}:${env.KOALA_SECRET_KEY}`;
    const base64Auth = btoa(credenciais); 

    // 3. Faz a requisição para a API da Koala
    const respostaKoala = await fetch('https://api.koalapag.com/v1/payment-transaction/create', {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${base64Auth}`,
        'Content-Type': 'application/json',
        'accept': 'application/json'
      },
      body: JSON.stringify({
        payment_method: "pix",
        // A Koala exige o valor em centavos (Ex: R$ 50,00 = 5000)
        amount: Math.round(valor * 100), 
        
        // URL que receberá a notificação de pagamento (seu webhook.js)
        // ⚠️ LEMBRE-SE DE TROCAR PELO SEU DOMÍNIO REAL
        postback_url: "https://SEU_DOMINIO_AQUI.com/webhook", 
        
        customer: {
          name: nome,
          email: email,
          document: {
            type: "cpf", 
            // Remove pontos, traços e espaços do CPF
            number: cpf.replace(/\D/g, '') 
          },
          // Remove parênteses, traços e espaços do telefone
          phone: telefone ? telefone.replace(/\D/g, '') : "" 
        },
        items: [
          {
            title: "Depósito de Saldo",
            unit_price: Math.round(valor * 100), 
            quantity: 1,
            tangible: false,
            // ⚠️ CRUCIAL: O webhook devolverá isso como "ExternalId". 
            // Use o ID do usuário logado ou o e-mail para identificar quem pagou!
            external_ref: id_do_usuario || email 
          }
        ]
      })
    });

    // 4. Lê a resposta da Koala
    const dados = await respostaKoala.json();

    // Se a Koala retornar algum erro (ex: CPF inválido, chave errada)
    if (!respostaKoala.ok) {
      console.error('Erro retornado pela Koala:', dados);
      return new Response(JSON.stringify({ 
        erro: dados.message || 'Erro ao gerar pagamento na Koala.' 
      }), { 
        status: 400, 
        headers: { 'Content-Type': 'application/json' } 
      });
    }

    // 5. Retorna os dados para o seu frontend exibir o QR Code
    // (A Koala pode retornar o QR Code em campos diferentes dependendo da versão, 
    // então deixamos um fallback para garantir que não venha vazio).
    const qrCodeFinal = dados.qr_code || dados.qrcode || dados.pix_qr_code || dados.emv;
    const copiaEColaFinal = dados.emv || dados.pix_copia_e_cola || dados.qr_code_text;

    return new Response(JSON.stringify({
      sucesso: true,
      transaction_id: dados.id || dados.Id, // Salva isso no seu banco se precisar
      qrcode_imagem: qrCodeFinal, // Pode ser a URL da imagem ou o Base64
      copia_e_cola: copiaEColaFinal // O código para o cliente colar no banco
    }), { 
      status: 200, 
      headers: { 'Content-Type': 'application/json' } 
    });

  } catch (error) {
    console.error('Erro interno no Worker:', error);
    return new Response(JSON.stringify({ erro: 'Erro interno no servidor ao processar pagamento.' }), { 
      status: 500, 
      headers: { 'Content-Type': 'application/json' } 
    });
  }
}
