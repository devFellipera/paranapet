
(() => {
    "use strict";

    // =====================================
    // 1. CONEXÃO SUPABASE
    // =====================================

    if (!window.supabase) {
        console.error("Biblioteca Supabase não carregada.");
        return;
    }

    if (
        !window.PARANA_CONFIG ||
        !window.PARANA_CONFIG.supabaseUrl ||
        !window.PARANA_CONFIG.supabaseKey
    ) {
        console.error("Configurações do Supabase não encontradas.");
        return;
    }

    const supabaseClient = window.supabase.createClient(
        window.PARANA_CONFIG.supabaseUrl,
        window.PARANA_CONFIG.supabaseKey
    );

    window.PARANA_CONFIG.client = supabaseClient;

    const STORAGE_BUCKET = "products-images";

    console.log("Para'Ná Petshop: Supabase inicializado.");

    // =====================================
    // 2. ELEMENTOS DO LOGIN
    // =====================================

    const loginPanel = document.getElementById("loginPanel");
    const adminPanel = document.getElementById("adminPanel");

    const loginForm = document.getElementById("loginForm");
    const adminEmail = document.getElementById("adminEmail");
    const adminPassword = document.getElementById("adminPassword");
    const loginButton = document.getElementById("loginButton");
    const loginMessage = document.getElementById("loginMessage");

    const logoutButton = document.getElementById("logoutButton");
    const adminUserEmail = document.getElementById("adminUserEmail");

    const navButtons = document.querySelectorAll(".admin-nav");

    // =====================================
    // 3. ELEMENTOS DOS PRODUTOS
    // =====================================

    const productsTableBody = document.getElementById("productsTableBody");
    const productSearch = document.getElementById("productSearch");
    const addProductButton = document.getElementById("addProductButton");

    const productModal = document.getElementById("productModal");
    const productModalTitle = document.getElementById("productModalTitle");
    const closeProductModal = document.getElementById("closeProductModal");
    const cancelProductButton = document.getElementById("cancelProductButton");

    const productForm = document.getElementById("productForm");
    const productId = document.getElementById("productId");
    const productName = document.getElementById("productName");
    const productDescription = document.getElementById("productDescription");
    const productCategory = document.getElementById("productCategory");
    const productSubcategory = document.getElementById("productSubcategory");
    const productPrice = document.getElementById("productPrice");
    const productPromotionalPrice = document.getElementById("productPromotionalPrice");
    const productImage = document.getElementById("productImage");
    const productImagePreview = document.getElementById("productImagePreview");

    const productAvailable = document.getElementById("productAvailable");
    const productFeatured = document.getElementById("productFeatured");
    const productShowOnHome = document.getElementById("productShowOnHome");

    const productFormMessage = document.getElementById("productFormMessage");
    const saveProductButton = document.getElementById("saveProductButton");
    // =====================================
    // ELEMENTOS DOS CUPONS
    // =====================================

    const couponsTableBody = document.getElementById("couponsTableBody");
    const couponSearch = document.getElementById("couponSearch");
    const addCouponButton = document.getElementById("addCouponButton");

    const couponModal = document.getElementById("couponModal");
    const couponModalTitle = document.getElementById("couponModalTitle");
    const couponForm = document.getElementById("couponForm");

    const couponId = document.getElementById("couponId");
    const couponCode = document.getElementById("couponCode");
    const couponDescription = document.getElementById("couponDescription");
    const couponDiscountType = document.getElementById("couponDiscountType");
    const couponDiscountValue = document.getElementById("couponDiscountValue");
    const couponMinimumOrder = document.getElementById("couponMinimumOrder");
    const couponUsageLimit = document.getElementById("couponUsageLimit");
    const couponExpiresAt = document.getElementById("couponExpiresAt");
    const couponActive = document.getElementById("couponActive");

    const couponFormMessage = document.getElementById("couponFormMessage");
    const saveCouponButton = document.getElementById("saveCouponButton");

    const closeCouponModalButton = document.getElementById("closeCouponModal");
    const cancelCouponButton = document.getElementById("cancelCouponButton");

    // =====================================
    // 4. ESTADO
    // =====================================

    let produtos = [];
    let categorias = [];
    let produtoEmEdicao = null;

    let cupons = [];
    let cupomEmEdicao = null;

    // =====================================
    // 5. FUNÇÕES AUXILIARES
    // =====================================

    function escaparHTML(valor) {
        return String(valor ?? "").replace(/[&<>"']/g, caractere => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[caractere]);
    }

    function formatarPreco(valor) {
        return Number(valor || 0).toLocaleString("pt-BR", {
            style: "currency",
            currency: "BRL"
        });
    }

    function mostrarMensagem(mensagem, tipo = "erro") {
        if (!loginMessage) return;

        loginMessage.textContent = mensagem;
        loginMessage.className = `login-message ${tipo}`;
    }

    function mostrarMensagemProduto(mensagem, tipo = "erro") {
        if (!productFormMessage) return;

        productFormMessage.textContent = mensagem;
        productFormMessage.className = `form-message ${tipo}`;
        productFormMessage.hidden = false;
    }

    function limparMensagemProduto() {
        if (!productFormMessage) return;

        productFormMessage.textContent = "";
        productFormMessage.hidden = true;
    }

    // =====================================
    // 6. TELAS
    // =====================================

    function mostrarLogin() {
        if (loginPanel) loginPanel.hidden = false;
        if (adminPanel) adminPanel.hidden = true;

        if (adminPassword) adminPassword.value = "";
    }

    function mostrarPainel(email) {

        if (loginPanel) loginPanel.hidden = true;
        if (adminPanel) adminPanel.hidden = false;

        if (adminUserEmail) {
            adminUserEmail.textContent = email || "Administrador";
        }

        abrirSecao("dashboard");
        carregarProdutos();
        carregarCategorias();
        carregarCupons();
    }

    // =====================================
    // 7. NAVEGAÇÃO
    // =====================================

    const secoesPermitidas = {
        dashboard: "Dashboard",
        products: "Produtos",
        coupons: "Cupons"
    };

    function abrirSecao(nome) {

        if (!secoesPermitidas[nome]) return;

        document.querySelectorAll(".admin-section").forEach(secao => {
            secao.hidden = true;
        });

        const secaoSelecionada = document.getElementById(
            `${nome}Section`
        );

        if (secaoSelecionada) {
            secaoSelecionada.hidden = false;
        }

        navButtons.forEach(botao => {
            botao.classList.toggle(
                "active",
                botao.dataset.section === nome
            );
        });

        const pageTitle = document.getElementById("pageTitle");

        if (pageTitle) {
            pageTitle.textContent = secoesPermitidas[nome];
        }

        if (nome === "products") {
            carregarProdutos();
        }

        if (nome === "coupons") {
            carregarCupons();
        }
    }

    navButtons.forEach(botao => {
        const nome = botao.dataset.section;

        if (!secoesPermitidas[nome]) {
            botao.hidden = true;
            return;
        }

        botao.addEventListener("click", () => abrirSecao(nome));
    });

    // =====================================
    // 8. VERIFICAÇÃO DO ADMINISTRADOR
    // =====================================

    async function verificarAdministrador(user) {
        if (!user) {
            return {
                autorizado: false,
                mensagem: "Usuário não autenticado."
            };
        }

        const { data, error } = await supabaseClient
            .from("admin_users")
            .select("user_id, role, active")
            .eq("user_id", user.id)
            .maybeSingle();

        if (error) {
            console.error("Erro ao verificar administrador:", error);

            return {
                autorizado: false,
                mensagem: "Não foi possível verificar sua autorização: " +
                    error.message
            };
        }

        if (!data) {
            return {
                autorizado: false,
                mensagem: "Este usuário não possui autorização para acessar o painel."
            };
        }

        if (!data.active) {
            return {
                autorizado: false,
                mensagem: "Seu acesso administrativo está desativado."
            };
        }

        return {
            autorizado: true,
            perfil: data
        };
    }

    // =====================================
    // 9. LOGIN
    // =====================================

    if (loginForm) {
        loginForm.addEventListener("submit", async event => {
            event.preventDefault();

            const email = adminEmail.value.trim();
            const password = adminPassword.value;

            if (!email || !password) {
                mostrarMensagem("Preencha o e-mail e a senha.");
                return;
            }

            loginButton.disabled = true;
            loginButton.textContent = "Verificando...";
            mostrarMensagem("");

            try {
                const { data, error } = await supabaseClient.auth
                    .signInWithPassword({
                        email,
                        password
                    });

                if (error) {
                    mostrarMensagem(
                        "Não foi possível entrar. Confira seu e-mail e senha."
                    );

                    console.error("Erro de autenticação:", error.message);
                    return;
                }

                const resultado = await verificarAdministrador(data.user);

                if (!resultado.autorizado) {
                    await supabaseClient.auth.signOut();

                    mostrarLogin();
                    mostrarMensagem(resultado.mensagem);
                    return;
                }

                mostrarPainel(data.user.email);

                console.log("Login autorizado:", resultado.perfil.role);

            } catch (error) {
                console.error("Erro no login:", error);
                mostrarMensagem("Ocorreu um erro ao realizar o login.");

            } finally {
                loginButton.disabled = false;
                loginButton.textContent = "Entrar no painel";
            }
        });
    }

    // =====================================
    // 10. SAIR DO PAINEL
    // =====================================

    if (logoutButton) {
        logoutButton.addEventListener("click", async () => {
            logoutButton.disabled = true;

            const { error } = await supabaseClient.auth.signOut();

            logoutButton.disabled = false;

            if (error) {
                console.error("Erro ao sair:", error.message);
                return;
            }

            mostrarLogin();
            mostrarMensagem("Você saiu do painel.", "success");
        });
    }


// =====================================
// 11. CATÁLOGOS E CATEGORIAS INTERNAS
// =====================================

const categoriasPorCatalogo = {
    cachorro: [
        "Rações",
        "Petiscos",
        "Brinquedos",
        "Higiene",
        "Acessórios"
    ],
    gato: [
        "Rações",
        "Petiscos",
        "Brinquedos",
        "Higiene",
        "Acessórios"
    ],
    ave: [
        "Rações",
        "Petiscos",
        "Gaiolas",
        "Brinquedos",
        "Acessórios"
    ],
    peixe: [
        "Rações",
        "Aquários",
        "Acessórios",
        "Tratamento de água"
    ],
    acessorio: [
        "Coleiras",
        "Guias",
        "Camas",
        "Comedouros",
        "Bebedouros",
        "Brinquedos",
        "Transporte",
        "Outros"
    ]
};

async function carregarCategorias() {
    if (!productCategory) return;

    const { data, error } = await supabaseClient
        .from("categories")
        .select("id, name, slug")
        .eq("active", true)
        .order("id", { ascending: true });

    if (error) {
        console.error("Erro ao carregar catálogos:", error);
        mostrarMensagemProduto("Não foi possível carregar os catálogos.");
        return;
    }

    categorias = data || [];

    productCategory.innerHTML = `
        <option value="">Selecione o catálogo</option>
        ${categorias.map(categoria => `
            <option value="${categoria.id}">
                ${escaparHTML(categoria.name)}
            </option>
        `).join("")}
    `;

    atualizarCategoriasInternas();
    renderizarProdutos();
}

function atualizarCategoriasInternas(valorSelecionado = "") {
    if (!productCategory || !productSubcategory) return;

    const catalogo = categorias.find(
        item => String(item.id) === String(productCategory.value)
    );

    if (!catalogo) {
        productSubcategory.innerHTML = `
            <option value="">Selecione primeiro o catálogo</option>
        `;
        return;
    }

    const slug = catalogo.slug;
    const opcoes = categoriasPorCatalogo[slug] || [];

    productSubcategory.innerHTML = `
        <option value="">Selecione a categoria</option>
        ${opcoes.map(nome => `
            <option value="${escaparHTML(nome)}">
                ${escaparHTML(nome)}
            </option>
        `).join("")}
    `;

    if (valorSelecionado && opcoes.includes(valorSelecionado)) {
        productSubcategory.value = valorSelecionado;
    }
}

if (productCategory) {
    productCategory.addEventListener("change", () => {
        atualizarCategoriasInternas();
    });
}

function nomeCategoria(id) {
    const categoria = categorias.find(
        item => String(item.id) === String(id)
    );

    return categoria ? categoria.name : "Sem catálogo";
}


    // =====================================
    // 12. CARREGAR PRODUTOS
    // =====================================

    async function carregarProdutos() {
        if (!productsTableBody) return;

        productsTableBody.innerHTML = `
            <tr>
                <td colspan="5">Carregando produtos...</td>
            </tr>
        `;

        const { data, error } = await supabaseClient
            .from("products")
            .select("*")
            .order("created_at", { ascending: false });

        if (error) {
            console.error("Erro ao carregar produtos:", error);

            productsTableBody.innerHTML = `
                <tr>
                    <td colspan="5">
                        Não foi possível carregar os produtos.
                        <br>${escaparHTML(error.message)}
                    </td>
                </tr>
            `;

            return;
        }

        produtos = data || [];

        renderizarProdutos();
        atualizarDashboard();
    }

    // =====================================
    // 13. RENDERIZAR PRODUTOS
    // =====================================

    function renderizarProdutos() {
        if (!productsTableBody) return;

        const busca = productSearch
            ? productSearch.value.trim().toLowerCase()
            : "";

        const filtrados = produtos.filter(produto => {
            const nome = (produto.name || "").toLowerCase();
            const categoria = nomeCategoria(produto.category_id).toLowerCase();

            return nome.includes(busca) || categoria.includes(busca);
        });

        if (!filtrados.length) {
            productsTableBody.innerHTML = `
                <tr>
                    <td colspan="5">
                        Nenhum produto encontrado.
                    </td>
                </tr>
            `;
            return;
        }

        productsTableBody.innerHTML = filtrados.map(produto => {
            const preco = produto.promotional_price &&
                Number(produto.promotional_price) > 0
                ? `
                    <strong>${formatarPreco(produto.promotional_price)}</strong>
                    <small style="text-decoration:line-through; opacity:.6;">
                        ${formatarPreco(produto.price)}
                    </small>
                `
                : `<strong>${formatarPreco(produto.price)}</strong>`;

            return `
                <tr>
                    <td>
                        <div class="product-table-info">
                            ${produto.image_url ? `
                                <img
                                    src="${escaparHTML(produto.image_url)}"
                                    alt="${escaparHTML(produto.name)}"
                                    class="product-table-image"
                                >
                            ` : ""}

                            <div>
                                <strong>${escaparHTML(produto.name)}</strong>
                                ${produto.featured ? "<small>Destaque</small>" : ""}
                            </div>
                        </div>
                    </td>

                    <td>${escaparHTML(nomeCategoria(produto.category_id))}</td>

                    <td>${preco}</td>

                    <td>
                        <button
                            type="button"
                            class="status-toggle ${produto.available ? "available" : "unavailable"}"
                            data-action="availability"
                            data-id="${produto.id}"
                        >
                            ${produto.available ? "Disponível" : "Indisponível"}
                        </button>
                    </td>

                    <td>
                        <div class="product-actions">
                            <button
                                type="button"
                                data-action="edit"
                                data-id="${produto.id}"
                            >
                                Editar
                            </button>

                            <button
                                type="button"
                                data-action="delete"
                                data-id="${produto.id}"
                                class="delete-button"
                            >
                                Excluir
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join("");
    }

    if (productSearch) {
        productSearch.addEventListener("input", renderizarProdutos);
    }

    // =====================================
    // 14. DASHBOARD
    // =====================================

    function atualizarDashboard() {
        const totalProducts = document.getElementById("totalProducts");

        if (totalProducts) {
            totalProducts.textContent = produtos.length;
        }

        const recentActivity = document.getElementById("recentActivity");

        if (recentActivity) {
            recentActivity.textContent = produtos.length
                ? `${produtos.length} produto(s) cadastrado(s).`
                : "Nenhum produto cadastrado ainda.";
        }
    }

    // =====================================
    // 14.1. GERENCIAMENTO DE CUPONS
    // =====================================

    function mostrarMensagemCupom(mensagem, tipo = "erro") {
        if (!couponFormMessage) return;

        couponFormMessage.textContent = mensagem;
        couponFormMessage.className = `form-message ${tipo}`;
        couponFormMessage.hidden = false;
    }

    function limparMensagemCupom() {
        if (!couponFormMessage) return;

        couponFormMessage.textContent = "";
        couponFormMessage.hidden = true;
    }

    function formatarValidade(data) {
        if (!data) return "Sem validade";

        return new Date(data).toLocaleDateString("pt-BR");
    }

    function statusCupom(cupom) {
        if (!cupom.active) return "Inativo";

        if (cupom.expires_at && new Date(cupom.expires_at) < new Date()) {
            return "Expirado";
        }

        if (
            cupom.usage_limit !== null &&
            Number(cupom.usage_count) >= Number(cupom.usage_limit)
        ) {
            return "Limite atingido";
        }

        return "Ativo";
    }

    function formatarDesconto(cupom) {
        const valor = Number(cupom.discount_value);

        return cupom.discount_type === "percentage"
            ? `${valor}%`
            : formatarPreco(valor);
    }

    async function carregarCupons() {
        if (!couponsTableBody) return;

        couponsTableBody.innerHTML = `
            <tr>
                <td colspan="6">Carregando cupons...</td>
            </tr>
        `;

        const { data, error } = await supabaseClient
            .from("coupons")
            .select("*")
            .order("created_at", { ascending: false });

        if (error) {
            console.error("Erro ao carregar cupons:", error);

            couponsTableBody.innerHTML = `
                <tr>
                    <td colspan="6">
                        Não foi possível carregar os cupons.
                        <br>${escaparHTML(error.message)}
                    </td>
                </tr>
            `;

            return;
        }

        cupons = data || [];

        renderizarCupons();
        atualizarDashboardCupons();
    }

    function renderizarCupons() {
        if (!couponsTableBody) return;

        const busca = couponSearch
            ? couponSearch.value.trim().toLowerCase()
            : "";

        const filtrados = cupons.filter(cupom => {
            return (
                (cupom.code || "").toLowerCase().includes(busca) ||
                (cupom.description || "").toLowerCase().includes(busca)
            );
        });

        if (!filtrados.length) {
            couponsTableBody.innerHTML = `
                <tr>
                    <td colspan="6">
                        Nenhum cupom encontrado.
                    </td>
                </tr>
            `;
            return;
        }

        couponsTableBody.innerHTML = filtrados.map(cupom => {
            const status = statusCupom(cupom);

            return `
                <tr>
                    <td>
                        <strong>${escaparHTML(cupom.code)}</strong>
                        ${cupom.description ? `
                            <small>${escaparHTML(cupom.description)}</small>
                        ` : ""}
                    </td>

                    <td>${formatarDesconto(cupom)}</td>

                    <td>${formatarPreco(cupom.minimum_order)}</td>

                    <td>${formatarValidade(cupom.expires_at)}</td>

                    <td>
                        <span class="status-toggle ${
                            status === "Ativo" ? "available" : "unavailable"
                        }">
                            ${status}
                        </span>
                    </td>

                    <td>
                        <div class="product-actions">

                            <button
                                type="button"
                                data-coupon-action="edit"
                                data-id="${cupom.id}"
                            >
                                Editar
                            </button>

                            <button
                                type="button"
                                data-coupon-action="toggle"
                                data-id="${cupom.id}"
                            >
                                ${cupom.active ? "Desativar" : "Ativar"}
                            </button>

                            <button
                                type="button"
                                class="delete-button"
                                data-coupon-action="delete"
                                data-id="${cupom.id}"
                            >
                                Excluir
                            </button>

                        </div>
                    </td>
                </tr>
            `;
        }).join("");
    }

    function atualizarDashboardCupons() {
        const totalCoupons = document.getElementById("totalCoupons");

        if (!totalCoupons) return;

        const ativos = cupons.filter(
            cupom => statusCupom(cupom) === "Ativo"
        );

        totalCoupons.textContent = ativos.length;
    }

    function abrirModalCupom(cupom = null) {
        if (!couponModal || !couponForm) return;

        cupomEmEdicao = cupom;

        couponForm.reset();
        limparMensagemCupom();

        if (couponId) {
            couponId.value = cupom?.id || "";
        }

        if (couponModalTitle) {
            couponModalTitle.textContent = cupom
                ? "Editar cupom"
                : "Novo cupom";
        }

        if (couponCode) {
            couponCode.value = cupom?.code || "";
        }

        if (couponDescription) {
            couponDescription.value = cupom?.description || "";
        }

        if (couponDiscountType) {
            couponDiscountType.value = cupom?.discount_type || "percentage";
        }

        if (couponDiscountValue) {
            couponDiscountValue.value = cupom?.discount_value ?? "";
        }

        if (couponMinimumOrder) {
            couponMinimumOrder.value = cupom?.minimum_order ?? 0;
        }

        if (couponUsageLimit) {
            couponUsageLimit.value = cupom?.usage_limit ?? "";
        }

        if (couponExpiresAt) {
            couponExpiresAt.value = cupom?.expires_at
                ? new Date(cupom.expires_at).toISOString().slice(0, 16)
                : "";
        }

        if (couponActive) {
            couponActive.checked = cupom ? cupom.active : true;
        }

        couponModal.hidden = false;
    }

    function fecharModalCupom() {
        if (!couponModal) return;

        couponModal.hidden = true;
        cupomEmEdicao = null;
        limparMensagemCupom();
    }

    // Abrir formulário
    if (addCouponButton) {
        addCouponButton.addEventListener("click", () => {
            abrirModalCupom();
        });
    }

    // Fechar formulário
    if (closeCouponModalButton) {
        closeCouponModalButton.addEventListener("click", fecharModalCupom);
    }

    if (cancelCouponButton) {
        cancelCouponButton.addEventListener("click", fecharModalCupom);
    }

    // Pesquisa
    if (couponSearch) {
        couponSearch.addEventListener("input", renderizarCupons);
    }

    // Salvar cupom
    if (couponForm) {
        couponForm.addEventListener("submit", async event => {
            event.preventDefault();

            limparMensagemCupom();

            const codigo = couponCode.value.trim().toUpperCase();
            const tipo = couponDiscountType.value;
            const valor = Number(couponDiscountValue.value);
            const pedidoMinimo = Number(couponMinimumOrder.value || 0);

            const limite = couponUsageLimit.value.trim()
                ? Number(couponUsageLimit.value)
                : null;

            if (!codigo) {
                mostrarMensagemCupom("Informe o código do cupom.");
                return;
            }

            if (!/^[A-Z0-9_-]+$/.test(codigo)) {
                mostrarMensagemCupom(
                    "Use somente letras, números, hífen ou underline no código."
                );
                return;
            }

            if (!Number.isFinite(valor) || valor <= 0) {
                mostrarMensagemCupom("Informe um desconto válido.");
                return;
            }

            if (tipo === "percentage" && valor > 100) {
                mostrarMensagemCupom("O desconto percentual não pode ultrapassar 100%.");
                return;
            }

            if (!Number.isFinite(pedidoMinimo) || pedidoMinimo < 0) {
                mostrarMensagemCupom("Informe um pedido mínimo válido.");
                return;
            }

            if (
                limite !== null &&
                (!Number.isInteger(limite) || limite <= 0)
            ) {
                mostrarMensagemCupom("O limite de usos deve ser um número inteiro positivo.");
                return;
            }

            let validade = null;

            if (couponExpiresAt.value) {
                const dataValidade = new Date(couponExpiresAt.value);

                if (Number.isNaN(dataValidade.getTime())) {
                    mostrarMensagemCupom("Informe uma data de validade válida.");
                    return;
                }

                validade = dataValidade.toISOString();
            }

            const dadosCupom = {
                code: codigo,
                description: couponDescription.value.trim() || null,
                discount_type: tipo,
                discount_value: valor,
                minimum_order: pedidoMinimo,
                usage_limit: limite,
                expires_at: validade,
                active: couponActive.checked
            };

            saveCouponButton.disabled = true;
            saveCouponButton.textContent = "Salvando...";

            try {
                let resultado;

                if (cupomEmEdicao) {
                    resultado = await supabaseClient
                        .from("coupons")
                        .update(dadosCupom)
                        .eq("id", cupomEmEdicao.id);
                } else {
                    resultado = await supabaseClient
                        .from("coupons")
                        .insert({
                            ...dadosCupom,
                            usage_count: 0
                        });
                }

                if (resultado.error) {
                    throw resultado.error;
                }

                fecharModalCupom();
                await carregarCupons();

            } catch (error) {
                console.error("Erro ao salvar cupom:", error);

                mostrarMensagemCupom(
                    error.code === "23505"
                        ? "Já existe um cupom com esse código."
                        : error.message || "Não foi possível salvar o cupom."
                );

            } finally {
                saveCouponButton.disabled = false;
                saveCouponButton.textContent = "Salvar cupom";
            }
        });
    }

    // Editar, ativar, desativar e excluir
    if (couponsTableBody) {
        couponsTableBody.addEventListener("click", async event => {
            const botao = event.target.closest("button[data-coupon-action]");

            if (!botao) return;

            const acao = botao.dataset.couponAction;
            const id = botao.dataset.id;

            const cupom = cupons.find(
                item => String(item.id) === String(id)
            );

            if (!cupom) return;

            if (acao === "edit") {
                abrirModalCupom(cupom);
                return;
            }

            if (acao === "toggle") {
                botao.disabled = true;

                const { error } = await supabaseClient
                    .from("coupons")
                    .update({ active: !cupom.active })
                    .eq("id", id);

                if (error) {
                    console.error("Erro ao alterar cupom:", error);
                    alert("Não foi possível alterar o cupom: " + error.message);
                    botao.disabled = false;
                    return;
                }

                await carregarCupons();
                return;
            }

            if (acao === "delete") {
                const confirmar = window.confirm(
                    `Deseja realmente excluir o cupom ${cupom.code}?`
                );

                if (!confirmar) return;

                botao.disabled = true;

                const { error } = await supabaseClient
                    .from("coupons")
                    .delete()
                    .eq("id", id);

                if (error) {
                    console.error("Erro ao excluir cupom:", error);
                    alert("Não foi possível excluir: " + error.message);
                    botao.disabled = false;
                    return;
                }

                await carregarCupons();
            }
        });
    }


    // =====================================
    // 15. ABRIR E FECHAR MODAL
    // =====================================

    function abrirModalProduto(produto = null) {
        if (!productModal || !productForm) return;

        produtoEmEdicao = produto;

        productForm.reset();
        limparMensagemProduto();

        if (productId) {
            productId.value = produto ? produto.id : "";
        }

        if (productModalTitle) {
            productModalTitle.textContent = produto
                ? "Editar produto"
                : "Adicionar produto";
        }

        if (productName) productName.value = produto?.name || "";
        if (productDescription) {
            productDescription.value = produto?.description || "";
        }

        if (productCategory) {
            productCategory.value = produto?.category_id || "";
        }

        if (productSubcategory) {
            productSubcategory.value = produto?.subcategory || "";
        }

        if (productPrice) {
            productPrice.value = produto?.price ?? "";
        }

        if (productPromotionalPrice) {
            productPromotionalPrice.value =
                produto?.promotional_price ?? "";
        }

        if (productAvailable) {
            productAvailable.checked = produto
                ? produto.available
                : true;
        }

        if (productFeatured) {
            productFeatured.checked = produto?.featured || false;
        }

        if (productShowOnHome) {
            productShowOnHome.checked = produto?.show_on_home || false;
        }

        if (productImage) productImage.value = "";

        mostrarPreview(produto?.image_url || "");

        productModal.hidden = false;
    }

    function fecharModalProduto() {
        if (!productModal) return;

        productModal.hidden = true;
        produtoEmEdicao = null;
        limparMensagemProduto();
    }

    if (addProductButton) {
        addProductButton.addEventListener("click", () => {
            abrirModalProduto();
        });
    }

    if (closeProductModal) {
        closeProductModal.addEventListener("click", fecharModalProduto);
    }

    if (cancelProductButton) {
        cancelProductButton.addEventListener("click", fecharModalProduto);
    }

    // =====================================
    // 16. PREVIEW DA IMAGEM
    // =====================================

    function mostrarPreview(url) {
        if (!productImagePreview) return;

        if (productImagePreview.tagName === "IMG") {
            productImagePreview.src = url || "";
            productImagePreview.hidden = !url;
            return;
        }

        productImagePreview.innerHTML = url
            ? `<img src="${escaparHTML(url)}" alt="Prévia do produto">`
            : "";
    }

    if (productImage) {
        productImage.addEventListener("change", () => {
            const arquivo = productImage.files?.[0];

            if (!arquivo) {
                mostrarPreview(produtoEmEdicao?.image_url || "");
                return;
            }

            if (!arquivo.type.startsWith("image/")) {
                mostrarMensagemProduto("Selecione um arquivo de imagem válido.");
                productImage.value = "";
                return;
            }

            if (arquivo.size > 5 * 1024 * 1024) {
                mostrarMensagemProduto("A imagem deve ter no máximo 5 MB.");
                productImage.value = "";
                return;
            }

            const urlTemporaria = URL.createObjectURL(arquivo);
            mostrarPreview(urlTemporaria);
            limparMensagemProduto();
        });
    }

    // =====================================
    // 17. ENVIAR IMAGEM AO STORAGE
    // =====================================

    async function enviarImagem(arquivo) {
        if (!arquivo) return produtoEmEdicao?.image_url || null;

        const extensao = arquivo.name.split(".").pop().toLowerCase();
        const nomeArquivo = `${crypto.randomUUID()}.${extensao}`;
        const caminho = `produtos/${nomeArquivo}`;

        const { error } = await supabaseClient.storage
            .from(STORAGE_BUCKET)
            .upload(caminho, arquivo, {
                cacheControl: "3600",
                upsert: false,
                contentType: arquivo.type
            });

        if (error) {
            throw new Error(
                "Erro ao enviar imagem. Verifique o Storage: " + error.message
            );
        }

        const { data } = supabaseClient.storage
            .from(STORAGE_BUCKET)
            .getPublicUrl(caminho);

        return data.publicUrl;
    }

    // =====================================
    // 18. SALVAR PRODUTO
    // =====================================

    if (productForm) {
        productForm.addEventListener("submit", async event => {
            event.preventDefault();

            limparMensagemProduto();

            const nome = productName?.value.trim();
            const categoriaId = productCategory?.value;
            const preco = Number(productPrice?.value);
            const precoPromocional = productPromotionalPrice?.value
                ? Number(productPromotionalPrice.value)
                : null;

            if (!nome) {
                mostrarMensagemProduto("Informe o nome do produto.");
                return;
            }

            if (!categoriaId) {
                mostrarMensagemProduto("Selecione uma categoria.");
                return;
            }

            if (!Number.isFinite(preco) || preco < 0) {
                mostrarMensagemProduto("Informe um preço válido.");
                return;
            }

            if (
                precoPromocional !== null &&
                (!Number.isFinite(precoPromocional) ||
                    precoPromocional < 0 ||
                    precoPromocional >= preco)
            ) {
                mostrarMensagemProduto(
                    "O preço promocional deve ser menor que o preço normal."
                );
                return;
            }

            saveProductButton.disabled = true;
            saveProductButton.textContent = "Salvando...";

            try {
                const arquivo = productImage?.files?.[0] || null;
                const imagemUrl = await enviarImagem(arquivo);

                const dadosProduto = {
                    name: nome,
                    description: productDescription?.value.trim() || null,
                    category_id: Number(categoriaId),
                    subcategory: productSubcategory?.value.trim() || null,
                    price: preco,
                    promotional_price: precoPromocional,
                    image_url: imagemUrl,
                    available: productAvailable?.checked ?? true,
                    featured: productFeatured?.checked ?? false,
                    show_on_home: productShowOnHome?.checked ?? false
                };

                let resultado;

                if (produtoEmEdicao) {
                    resultado = await supabaseClient
                        .from("products")
                        .update(dadosProduto)
                        .eq("id", produtoEmEdicao.id);
                } else {
                    resultado = await supabaseClient
                        .from("products")
                        .insert(dadosProduto);
                }

                if (resultado.error) {
                    throw resultado.error;
                }

                fecharModalProduto();
                await carregarProdutos();

                console.log(
                    produtoEmEdicao
                        ? "Produto atualizado."
                        : "Produto cadastrado."
                );

            } catch (error) {
                console.error("Erro ao salvar produto:", error);

                mostrarMensagemProduto(
                    error.message || "Não foi possível salvar o produto."
                );

            } finally {
                saveProductButton.disabled = false;
                saveProductButton.textContent = "Salvar produto";
            }
        });
    }

    // =====================================
    // 19. EDITAR, EXCLUIR E DISPONIBILIDADE
    // =====================================

    if (productsTableBody) {
        productsTableBody.addEventListener("click", async event => {
            const botao = event.target.closest("button[data-action]");

            if (!botao) return;

            const acao = botao.dataset.action;
            const id = botao.dataset.id;

            const produto = produtos.find(
                item => String(item.id) === String(id)
            );

            if (!produto) return;

            if (acao === "edit") {
                abrirModalProduto(produto);
                return;
            }

            if (acao === "delete") {
                const confirmar = window.confirm(
                    `Deseja realmente excluir "${produto.name}"?`
                );

                if (!confirmar) return;

                botao.disabled = true;

                const { error } = await supabaseClient
                    .from("products")
                    .delete()
                    .eq("id", id);

                if (error) {
                    console.error("Erro ao excluir produto:", error);
                    alert("Não foi possível excluir: " + error.message);
                    botao.disabled = false;
                    return;
                }

                await carregarProdutos();
                return;
            }

            if (acao === "availability") {
                botao.disabled = true;

                const { error } = await supabaseClient
                    .from("products")
                    .update({
                        available: !produto.available
                    })
                    .eq("id", id);

                if (error) {
                    console.error("Erro ao alterar disponibilidade:", error);
                    alert("Não foi possível alterar a disponibilidade.");
                    botao.disabled = false;
                    return;
                }

                await carregarProdutos();
            }
        });
    }
    

    // =====================================
    // 20. RESTAURAR SESSÃO
    // =====================================

    async function iniciarPainel() {
        mostrarLogin();

        const { data, error } = await supabaseClient.auth.getSession();

        if (error) {
            console.error("Erro ao recuperar sessão:", error.message);
            return;
        }

        const session = data.session;

        if (!session) {
            console.log("Nenhuma sessão administrativa ativa.");
            return;
        }

        const resultado = await verificarAdministrador(session.user);

        if (!resultado.autorizado) {
            await supabaseClient.auth.signOut();

            mostrarLogin();
            mostrarMensagem(resultado.mensagem);
            return;
        }

        mostrarPainel(session.user.email);

        console.log("Sessão administrativa restaurada.");
    }

    // Detecta encerramento da sessão
    supabaseClient.auth.onAuthStateChange(event => {
        if (event === "SIGNED_OUT") {
            mostrarLogin();
        }
    });

    // =====================================
    // 21. INICIALIZAÇÃO
    // =====================================

    iniciarPainel();

})();
