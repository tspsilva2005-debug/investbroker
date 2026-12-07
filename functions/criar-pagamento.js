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

    // --- VALIDAÇÃO DE CPF ---
    // Remove caracteres não numéricos
    const cpfLimpo = String(cpf).replace(/\D/g, '');
    
    // Função para validar CPF (evita erro 400 do gateway por CPF inválido)
    const validarCPF = (strCPF) => {
        if (strCPF.length !== 11) return false;
        let soma = 0;
        let resto;
        if (/^(\d)\1{10}$/.test(strCPF)) return false; // Rejeita CPFs como 111.111.111-11
        
        for (let i = 1; i <= 9; i++) soma = soma + parseInt(strCPF.substring(i-1, i)) * (11 - i);
        resto = (soma * 10) % 11;
        if ((resto == 10) || (resto == 11)) resto = 0;
        if (resto != parseInt(strCPF.substring(9, 10))) return false;
        
        soma = 0;
        for (let i = 1; i <= 10; i++) soma = soma + parseInt(strCPF.substring(i-1, i)) * (12 - i);
        resto = (soma * 10) % 11;
        if ((resto == 10) || (resto == 11)) resto = 0;
        if (resto != parseInt(strCPF.substring(10, 11))) return false;
        
        return true;
    };

    if (!validarCPF(cpfLimpo)) {
        return new Response(JSON.stringify({ 
            erro: 'O CPF informado é inválido. Verifique os números.' 
        }), { status: 400, headers: { 'Content-Type': 'application/json' } });
    }

    // Verifica se as variáveis de ambiente estão presentes
    if (!env.KOALA_PUBLIC_KEY || !env.KOALA_SECRET_KEY) {
        return new Response(JSON.stringify({ erro: 'Chaves da API não configuradas no servidor.' }), { 
            status: 500, headers: { 'Content-Type': 'application/json' } 
        });
    }

    const credenciais = `${env.KOALA_PUBLIC_KEY}:${env.KOALA_SECRET_KEY}`;
    const base64Auth = btoa(credenciais); 

    // --- FORMATAÇÃO DO TELEFONE ---
    // Adiciona o +55 se não existir para evitar erro do gateway
    let telefoneFormatado = String(telefone || "").replace(/\D/g, '');
    if (telefoneFormatado.length >= 10 && telefoneFormatado.length <= 11) {
        telefoneFormatado = `+55${telefoneFormatado}`;
    } else {
        telefoneFormatado = "+5511999999999"; // Fallback
    }

    const payloadKoala = {
      payment_method: "pix",
      amount: Math.round(valor * 100), 
      postback_url: "https://investbrokerr.pages.dev/webhook", 
      customer: {
        name: nome.trim(), // Remove espaços extras
        email: email,
        document: { type: "cpf", number: cpfLimpo },
        phone: telefoneFormatado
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

    // Log para depuração
    console.log("========== RESPOSTA DA API KOALA ==========");
    console.log(JSON.stringify(dados, null, 2));
    console.log("===========================================");

    if (!respostaKoala.ok) {
      return new Response(JSON.stringify({ 
        erro: `Koala: ${dados.message || JSON.stringify(dados)}` 
      }), { status: 400, headers: { 'Content-Type': 'application/json' } });
    }

    // Busca profunda pelo código PIX na resposta
    let codigoPix = 
      dados.emv || 
      dados.pix_copia_e_cola || 
      dados.qr_code_text || 
      dados.qr_code || 
      (dados.pix && (dados.pix.emv || dados.pix.code || dados.pix.qr_code || dados.pix.payload || dados.pix.copia_e_cola)) || 
      (dados.data && (dados.data.emv || dados.data.qr_code || dados.data.payload || dados.data.copia_e_cola)) ||
      (dados.transaction && (dados.transaction.pix_code || dados.transaction.qr_code || dados.transaction.emv));

    // Varredura profunda: tenta achar qualquer string que comece com "000201"
    if (!codigoPix) {
      const buscarCodigo = (obj) => {
        for (let key in obj) {
          if (typeof obj[key] === 'string' && obj[key].startsWith('000201')) return obj[key];
          if (typeof obj[key] === 'object' && obj[key] !== null) {
            const result = buscarCodigo(obj[key]);
            if (result) return result;
          }
        }
        return null;
      };
      codigoPix = buscarCodigo(dados);
    }

    if (!codigoPix) {
       return new Response(JSON.stringify({ 
        erro: "O gateway gerou a transação, mas não encontramos o código PIX na resposta. Verifique os logs." 
      }), { status: 500, headers: { 'Content-Type': 'application/json' } });
    }

    return new Response(JSON.stringify({
      sucesso: true,
      copia_e_cola: codigoPix
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });

  } catch (error) {
    console.error("Erro na Function:", error.message);
    return new Response(JSON.stringify({ erro: `Servidor: ${error.message}` }), { 
      status: 500, headers: { 'Content-Type': 'application/json' } 
    });
  }
}
