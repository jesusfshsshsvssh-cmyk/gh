let dbPacientes = JSON.parse(localStorage.getItem('neurofocus_db')) || [];
let dbProfissionais = JSON.parse(localStorage.getItem('neurofocus_profs')) || [];
let deleteTarget = null;
window.currentTab = 'paciente';
window.isRegistering = false;

// Formatação e Validação
function soLetras(i) { i.value = i.value.replace(/[0-9]/g, ""); }
function soNumeros(i) { i.value = i.value.replace(/\D/g, ""); }

function mascaraCPF(i) {
    if (window.currentTab === 'paciente' || i.id === 'new-prof-cpf' || i.id === 'reg-cpf') {
        let v = i.value.replace(/\D/g, "").substring(0, 11);
        v = v.replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2");
        i.value = v;
    }
}

function calcularIdade(nasc, targetId) {
    if(!nasc) return;
    const dataNasc = new Date(nasc);
    const hoje = new Date();
    let idade = hoje.getFullYear() - dataNasc.getFullYear();
    if (hoje.getMonth() < dataNasc.getMonth() || (hoje.getMonth() == dataNasc.getMonth() && hoje.getDate() < dataNasc.getDate())) idade--;
    document.getElementById(targetId).value = (idade >= 0 ? idade : 0);
}

// Alertas de Sistema
function showInfo(msg, type) {
    const box = document.getElementById('infobox');
    const icon = document.getElementById('info-icon');
    box.className = `fixed left-1/2 -translate-x-1/2 z-[200] p-4 rounded-lg shadow-2xl flex items-center gap-3 w-[90%] max-w-[350px] show ${type === 'success' ? 'bg-green-600 text-white' : (type === 'error' ? 'bg-red-600 text-white' : 'bg-blue-600 text-white')} border`;
    icon.className = `fas ${type === 'success' ? 'fa-check-circle' : (type === 'error' ? 'fa-exclamation-circle' : 'fa-spinner fa-spin')}`;
    document.getElementById('info-message').innerText = msg;
    if(type !== 'waiting') setTimeout(() => box.classList.remove('show'), 3000);
}

// Função de GPS Localização
function getLocation() {
    if (!navigator.geolocation) return showInfo("GPS não suportado", "error");
    showInfo("Buscando sua posição...", "waiting");
    navigator.geolocation.getCurrentPosition(async (position) => {
        const { latitude, longitude } = position.coords;
        try {
            const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`);
            const data = await res.json();
            if (data.address) {
                const a = data.address;
                document.getElementById('reg-endereco').value = (a.road || "") + (a.house_number ? ", " + a.house_number : "");
                document.getElementById('reg-cidade').value = (a.city || a.town || "") + " - " + (a.state || "");
                document.getElementById('cep-input').value = a.postcode ? a.postcode.replace(/\D/g, "") : "";
                showInfo("Localizado!", "success");
            }
        } catch (e) { showInfo("Erro no endereço", "error"); }
    }, (err) => showInfo("GPS falhou ou foi negado", "error"));
}

// Controle de Login e Abas
function switchLoginTab(tab) {
    if(window.isRegistering) return;
    document.querySelectorAll('[id^="tab-"]').forEach(btn => btn.classList.remove('active-tab'));
    document.getElementById('tab-'+tab).classList.add('active-tab');
    window.currentTab = tab;
    
    const input = document.getElementById('login-id-input');
    input.value = "";
    input.placeholder = tab === 'dono' ? "Login Administrativo" : (tab === 'profissional' ? "Código" : "CPF");
    document.getElementById('toggle-register-text').classList.toggle('hidden', tab !== 'paciente');
}

function toggleRegister() {
    window.isRegistering = !window.isRegistering;
    document.getElementById('register-only-fields').classList.toggle('hidden');
    document.getElementById('login-id-input').classList.toggle('hidden');
    document.getElementById('btn-submit').innerText = window.isRegistering ? "Cadastrar" : "Entrar";
    document.getElementById('toggle-link').innerText = window.isRegistering ? "Voltar ao Login" : "Crie aqui";
}

// Autenticação Principal
function handleAuth(e) {
    e.preventDefault();
    const login = document.getElementById('login-id-input').value;
    const senha = document.getElementById('password-input').value;

    if (window.isRegistering) {
        dbPacientes.push({ 
            nome: document.getElementById('reg-nome').value, 
            cpf: document.getElementById('reg-cpf').value, 
            idade: document.getElementById('reg-idade-auto').value, 
            senha: senha 
        });
        localStorage.setItem('neurofocus_db', JSON.stringify(dbPacientes));
        showInfo("Conta Criada!", "success"); 
        toggleRegister();
    } else {
        if(window.currentTab === 'dono' && login === 'adm123' && senha === '123') {
            abrirDashboard('dono');
        } else if(window.currentTab === 'profissional') {
            if(dbProfissionais.find(u => u.codigo === login && u.senha === senha)) abrirDashboard('prof');
            else showInfo("Código ou Senha incorretos", "error");
        } else {
            if(dbPacientes.find(p => p.cpf === login && p.senha === senha)) abrirDashboard('paciente');
            else showInfo("CPF ou Senha incorretos", "error");
        }
    }
}

function abrirDashboard(tipo) {
    document.getElementById('login-section').classList.add('hidden');
    document.getElementById('dashboard-section').classList.remove('hidden');
    if(tipo === 'dono') { 
        document.getElementById('nav-dono').classList.remove('hidden'); 
        showAdminTab('pacientes'); 
    }
}

// Gerenciamento de Dados
function openDeleteModal(type, index) {
    deleteTarget = { type, index };
    document.getElementById('delete-modal').classList.remove('hidden');
}

function closeDeleteModal() { document.getElementById('delete-modal').classList.add('hidden'); }

document.getElementById('confirm-delete-btn').onclick = () => {
    if (deleteTarget.type === 'paciente') {
        dbPacientes.splice(deleteTarget.index, 1);
        localStorage.setItem('neurofocus_db', JSON.stringify(dbPacientes));
        showAdminTab('pacientes');
    } else {
        dbProfissionais.splice(deleteTarget.index, 1);
        localStorage.setItem('neurofocus_profs', JSON.stringify(dbProfissionais));
        showAdminTab('criar-prof');
    }
    showInfo("Removido com sucesso!", "success");
    closeDeleteModal();
};

function showAdminTab(tab) {
    document.querySelectorAll('.admin-content').forEach(c => c.classList.add('hidden'));
    document.getElementById('view-' + tab).classList.remove('hidden');
    
    // Atualizar Navegação
    document.querySelectorAll('#nav-dono button').forEach(b => b.classList.replace('admin-nav-active', 'text-slate-400'));
    document.getElementById('btn-nav-' + tab.replace('view-','')).classList.add('admin-nav-active');

    if(tab === 'pacientes') {
        document.getElementById('table-pacientes').innerHTML = dbPacientes.map((p, i) => `
            <tr class="hover:bg-slate-50">
                <td class="p-4 font-bold text-slate-700">${p.nome}</td>
                <td class="p-4">${p.cpf}</td>
                <td class="p-4">${p.idade} anos</td>
                <td class="p-4 text-center">
                    <button onclick="openDeleteModal('paciente', ${i})" class="text-red-500 hover:scale-110 transition-transform">
                        <i class="fas fa-trash-alt"></i>
                    </button>
                </td>
            </tr>
        `).join('');
    } else {
        document.getElementById('table-profissionais').innerHTML = dbProfissionais.map((p, i) => `
            <tr class="hover:bg-slate-50">
                <td class="p-3 font-bold">${p.nome}</td>
                <td class="p-3">${p.cpf}</td>
                <td class="p-3 font-mono text-blue-600">${p.codigo}</td>
                <td class="p-3 text-center">
                    <button onclick="openDeleteModal('prof', ${i})" class="text-red-500"><i class="fas fa-trash-alt"></i></button>
                </td>
            </tr>
        `).join('');
    }
}

function salvarProfissional() {
    const p = {
        nome: document.getElementById('new-prof-nome').value,
        cpf: document.getElementById('new-prof-cpf').value,
        codigo: document.getElementById('new-prof-codigo').value,
        senha: document.getElementById('new-prof-senha').value
    };
    if(!p.nome || !p.codigo) return showInfo("Preencha todos os campos", "error");
    dbProfissionais.push(p);
    localStorage.setItem('neurofocus_profs', JSON.stringify(dbProfissionais));
    showAdminTab('criar-prof');
    showInfo("Profissional Salvo!", "success");
}