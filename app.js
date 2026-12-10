
(() => {
    "use strict";

    // ==========================================
    // 1. CONFIGURAÇÃO DO SUPABASE
    // ==========================================

    const config = window.PARANA_CONFIG;

    if (!config?.supabaseUrl || !config?.supabaseKey) {
        console.error("Para'Ná Petshop: configuração do Supabase não encontrada.");
        return;
    }

    if (!window.supabase) {
        console.error("Para'Ná Petshop: biblioteca Supabase não carregada.");
        return;
    }

    const supabaseClient = window.supabase.createClient(
        config.supabaseUrl,
        config.supabaseKey
    );

    // ==========================================
    // 2. IDENTIFICAÇÃO DA PÁGINA
    // ==========================================

    function normalize(value) {
        return String(value || "")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .trim()
            .toLowerCase();
    }

    const catalogElement = document.body?.dataset?.catalog || "";

    const isHome =
        document.body?.dataset?.page === "home" || !catalogElement;

    const catalogMap = {
        cachorros: "cachorro",
        cachorro: "cachorro",
        gatos: "gato",
        gato: "gato",
        aves: "ave",
        ave: "ave",
        peixes: "peixe",
        peixe: "peixe",
        acessorios: "acessorio",
        acessorio: "acessorio"
    };

    const catalogSlug = catalogMap[normalize(catalogElement)];

    if (!isHome && !catalogSlug) {
        console.error(
            "Para'Ná Petshop: catálogo inválido. Verifique o data-catalog do HTML.",
            catalogElement
        );
        return;
    }

    // ==========================================
    // 3. ELEMENTOS E UTILITÁRIOS
    // ==========================================

    const $ = id => document.getElementById(id);

    const money = value =>
        Number(value || 0).toLocaleString("pt-BR", {
            style: "currency",
            currency: "BRL"
        });

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[char]);
    }

    // ==========================================
    // 4. ESTADO E PERSISTÊNCIA DO CARRINHO
    // ==========================================

    let products = [];
    let filter = "todos";
    let search = "";
    let sort = "default";

    const CART_STORAGE_KEY = "paranapet_cart_v1";

    function carregarCarrinhoSalvo() {
        try {
            const saved = localStorage.getItem(CART_STORAGE_KEY);

            if (!saved) return [];

            const parsed = JSON.parse(saved);

            if (!Array.isArray(parsed)) return [];

            return parsed
                .filter(item =>
                    item &&
                    item.id !== undefined &&
                    item.name &&
                    Number(item.price) >= 0 &&
                    Number(item.quantity) > 0
                )
                .map(item => ({
                    ...item,
                    price: Number(item.price),
                    quantity: Number(item.quantity)
                }));

        } catch (error) {
            console.error("Erro ao recuperar carrinho:", error);
            return [];
        }
    }

    // Carrinho inicializado no escopo principal.
    let cart = carregarCarrinhoSalvo();

    // Salvar alterações do carrinho.
    function salvarCarrinho() {
        try {
            localStorage.setItem(
                CART_STORAGE_KEY,
                JSON.stringify(cart)
            );
        } catch (error) {
            console.error("Erro ao salvar carrinho:", error);
        }
    }

    // ==========================================
    // 4.1. ESTADO DOS CUPONS
    // ==========================================

    let appliedCoupon = null;
    let couponInputValue = "";
    let couponMessage = "";
    let couponMessageType = "";
    let validatingCoupon = false;

    // ==========================================
    // 5. CONVERTER PRODUTOS
    // ==========================================

    function prepareProducts(data) {
        return (data || []).map(product => {
            const price = Number(product.price || 0);

            const promotionalPrice =
                product.promotional_price !== null
                    ? Number(product.promotional_price)
                    : null;

            const hasPromotion =
                promotionalPrice !== null &&
                promotionalPrice > 0 &&
                promotionalPrice < price;

            return {
                ...product,
                price,
                promotional_price: promotionalPrice,
                finalPrice: hasPromotion ? promotionalPrice : price,
                category: product.subcategory || "Geral",
                image: product.image_url || ""
            };
        });
    }

    // ==========================================
    // 6. BUSCAR PRODUTOS NO SUPABASE
    // ==========================================

    async function fetchProducts() {
        const { data, error } = await supabaseClient
            .from("products")
            .select(`
                id,
                name,
                description,
                category_id,
                subcategory,
                price,
                promotional_price,
                image_url,
                available,
                active,
                featured,
                show_on_home,
                display_order,
                created_at
            `)
            .eq("available", true)
            .eq("active", true)
            .order("display_order", { ascending: true })
            .order("created_at", { ascending: false });

        if (error) throw error;

        return prepareProducts(data);
    }

    // ==========================================
    // 7. CARREGAR PÁGINA INICIAL
    // ==========================================

    async function loadHomeProducts() {
        const featuredContainer = $("featuredProducts");
        const allContainer = $("allProducts");

        if (!featuredContainer && !allContainer) {
            console.error(
                "Para'Ná Petshop: elementos featuredProducts e allProducts não encontrados."
            );
            return;
        }

        if (featuredContainer) {
            featuredContainer.innerHTML = "<p>Carregando ofertas...</p>";
        }

        if (allContainer) {
            allContainer.innerHTML = "<p>Carregando produtos...</p>";
        }

        try {
            products = await fetchProducts();

            const featuredProducts = products.filter(
                product => product.featured === true
            );

            const homeProducts = products.filter(
                product => product.show_on_home === true
            );

            renderProductCards(featuredContainer, featuredProducts);
            renderProductCards(allContainer, homeProducts);

            console.log("Para'Ná Petshop: página inicial carregada.", {
                total: products.length,
                ofertas: featuredProducts.length,
                produtosNaVitrine: homeProducts.length
            });

        } catch (error) {
            console.error(
                "Erro ao carregar produtos da página inicial:",
                error
            );

            if (featuredContainer) {
                featuredContainer.innerHTML = `
                    <p class="catalog-error">
                        Não foi possível carregar as ofertas.
                    </p>
                `;
            }

            if (allContainer) {
                allContainer.innerHTML = `
                    <p class="catalog-error">
                        Não foi possível carregar os produtos.
                    </p>
                `;
            }
        }
    }

    // ==========================================
    // 8. CARREGAR CATÁLOGO
    // ==========================================

    async function loadCatalogProducts() {
        const container = $("catalogProducts");

        if (!container) {
            console.error(
                "Para'Ná Petshop: elemento catalogProducts não encontrado."
            );
            return;
        }

        container.innerHTML = "<p>Carregando produtos...</p>";

        try {
            const { data: category, error: categoryError } =
                await supabaseClient
                    .from("categories")
                    .select("id, name, slug")
                    .eq("slug", catalogSlug)
                    .eq("active", true)
                    .maybeSingle();

            if (categoryError) throw categoryError;

            if (!category) {
                throw new Error(
                    `Categoria "${catalogSlug}" não encontrada ou inativa.`
                );
            }

            const { data, error } = await supabaseClient
                .from("products")
                .select(`
                    id,
                    name,
                    description,
                    category_id,
                    subcategory,
                    price,
                    promotional_price,
                    image_url,
                    available,
                    active,
                    featured,
                    show_on_home,
                    display_order,
                    created_at
                `)
                .eq("category_id", category.id)
                .eq("available", true)
                .eq("active", true)
                .order("display_order", { ascending: true })
                .order("created_at", { ascending: false });

            if (error) throw error;

            products = prepareProducts(data);

            renderFilters();
            renderCatalogProducts();

            console.log(
                `Para'Ná Petshop: ${products.length} produto(s) carregado(s) no catálogo ${catalogSlug}.`
            );

        } catch (error) {
            console.error("Erro ao carregar catálogo:", error);

            products = [];

            container.innerHTML = `
                <p class="catalog-error">
                    Não foi possível carregar os produtos.
                    Tente novamente mais tarde.
                </p>
            `;

            if ($("productCount")) {
                $("productCount").textContent =
                    "Erro ao carregar produtos";
            }
        }
    }

    // ==========================================
    // 9. FILTROS DE SUBCATEGORIA
    // ==========================================

    function renderFilters() {
        const existingButtons = [
            ...document.querySelectorAll("[data-filter]")
        ];

        const container = existingButtons[0]?.parentElement;

        if (!container) {
            console.error("Container dos filtros não encontrado.");
            return;
        }

        const originalButton = existingButtons.find(
            button => normalize(button.dataset.filter) === "todos"
        );

        const buttonClass = originalButton?.className || "";

        existingButtons.forEach(button => button.remove());

        const categories = [
            ...new Set(
                products
                    .map(product => String(product.category || "").trim())
                    .filter(category =>
                        category &&
                        normalize(category) !== "geral"
                    )
            )
        ].sort((a, b) => a.localeCompare(b, "pt-BR"));

        function createFilterButton(label, value) {
            const button = document.createElement("button");

            button.type = "button";
            button.className = buttonClass;
            button.dataset.filter = value;
            button.textContent = label;

            button.classList.toggle(
                "active",
                normalize(filter) === normalize(value)
            );

            container.appendChild(button);
        }

        createFilterButton("Todos", "todos");

        categories.forEach(category => {
            createFilterButton(category, category);
        });
    }

    // ==========================================
    // 10. EXIBIR CARDS DOS PRODUTOS
    // ==========================================

    function renderProductCards(container, list) {
        if (!container) return;

        if (!list.length) {
            container.innerHTML = `
                <p class="catalog-empty">
                    Nenhum produto disponível nesta seção.
                </p>
            `;
            return;
        }

        container.innerHTML = list.map(product => {
            const name = escapeHTML(product.name);
            const category = escapeHTML(product.category);
            const description = escapeHTML(product.description || "");
            const image = escapeHTML(product.image);

            const hasPromotion =
                product.promotional_price !== null &&
                product.promotional_price > 0 &&
                product.promotional_price < product.price;

            const priceHTML = hasPromotion
                ? `
                    <div class="old-price">${money(product.price)}</div>
                    <div class="price">${money(product.finalPrice)}</div>
                `
                : `<div class="price">${money(product.finalPrice)}</div>`;

            const imageHTML = image
                ? `<img src="${image}" alt="${name}" loading="lazy">`
                : `<div class="product-no-image">Sem imagem</div>`;

            return `
                <article class="product-card">

                    <div class="product-image">
                        ${imageHTML}
                    </div>

                    <div class="product-info">

                        <small>${category.toUpperCase()}</small>

                        <h3>${name}</h3>

                        ${description
                            ? `<p class="product-description">${description}</p>`
                            : ""
                        }

                        ${priceHTML}

                        <small class="installment">
                            Consulte condições de pagamento
                        </small>

                        <button
                            type="button"
                            class="add-cart"
                            data-add="${escapeHTML(product.id)}"
                        >
                            ADICIONAR AO CARRINHO
                        </button>

                    </div>
                </article>
            `;
        }).join("");
    }

    // ==========================================
    // 11. EXIBIR PRODUTOS DO CATÁLOGO
    // ==========================================

    function renderCatalogProducts() {
        const container = $("catalogProducts");

        if (!container) return;

        let list = products.filter(product => {
            const matchesCategory =
                filter === "todos" ||
                normalize(product.category) === normalize(filter);

            const searchText = normalize([
                product.name,
                product.description,
                product.category
            ].join(" "));

            return matchesCategory && searchText.includes(search);
        });

        if (sort === "low") {
            list.sort((a, b) => a.finalPrice - b.finalPrice);
        }

        if (sort === "high") {
            list.sort((a, b) => b.finalPrice - a.finalPrice);
        }

        if (sort === "name") {
            list.sort((a, b) =>
                a.name.localeCompare(b.name, "pt-BR")
            );
        }

        if ($("productCount")) {
            $("productCount").textContent =
                `${list.length} produto(s) encontrado(s)`;
        }

        if ($("emptySearch")) {
            $("emptySearch").hidden = list.length > 0;
        }

        renderProductCards(container, list);
    }

    // ==========================================
    // 12. BUSCA E FILTROS
    // ==========================================

    function aplicarBuscaHome() {
        const containers = [
            $("featuredProducts"),
            $("allProducts")
        ];

        containers.forEach(container => {
            if (!container) return;

            container.querySelectorAll(".product-card").forEach(card => {
                const content = normalize(card.textContent);
                card.hidden = !content.includes(search);
            });
        });
    }

    function atualizarBusca() {
        if (isHome) {
            aplicarBuscaHome();
        } else {
            renderCatalogProducts();
        }
    }

    // ==========================================
    // 13. CÁLCULO DO CARRINHO E CUPONS
    // ==========================================

    function calcularValoresCarrinho() {
        const subtotal = cart.reduce(
            (sum, item) => sum + item.price * item.quantity,
            0
        );

        // Frete grátis a partir de R$ 30,00.
        // Abaixo de R$ 30,00, frete de R$ 2,99.
        const frete = subtotal === 0 || subtotal >= 30
            ? 0
            : 2.99;

        const desconto = appliedCoupon
            ? Math.min(Number(appliedCoupon.discount || 0), subtotal)
            : 0;

        const total = Math.max(0, subtotal - desconto) + frete;

        return {
            subtotal,
            desconto,
            frete,
            total
        };
    }

    // ==========================================
    // 13.1. VALIDAR CUPOM NO SUPABASE
    // ==========================================

    async function aplicarCupom() {
        const input = $("couponCode");

        if (validatingCoupon) return;

        const code = (input?.value || couponInputValue)
            .trim()
            .toUpperCase();

        if (!code) {
            couponMessage = "Digite um código de cupom.";
            couponMessageType = "error";
            renderCart();
            return;
        }

        if (!cart.length) {
            couponMessage = "Adicione produtos ao carrinho primeiro.";
            couponMessageType = "error";
            renderCart();
            return;
        }

        const subtotal = cart.reduce(
            (sum, item) => sum + item.price * item.quantity,
            0
        );

        validatingCoupon = true;
        couponInputValue = code;
        couponMessage = "Validando cupom...";
        couponMessageType = "info";

        renderCart();

        try {
            const { data, error } = await supabaseClient.rpc(
                "validate_coupon",
                {
                    p_code: code,
                    p_subtotal: subtotal
                }
            );

            if (error) throw error;

            if (!data || !data.valid) {
                appliedCoupon = null;

                couponMessage =
                    data?.message || "Não foi possível validar o cupom.";

                couponMessageType = "error";
                return;
            }

            appliedCoupon = {
                code: data.code,
                description: data.description,
                discount: Number(data.discount || 0)
            };

            couponMessage =
                data.message || "Cupom aplicado com sucesso!";

            couponMessageType = "success";

        } catch (error) {
            console.error("Erro ao validar cupom:", error);

            appliedCoupon = null;
            couponMessage = "Erro ao validar cupom. Tente novamente.";
            couponMessageType = "error";

        } finally {
            validatingCoupon = false;
            renderCart();
        }
    }

    // ==========================================
    // 13.2. REMOVER CUPOM
    // ==========================================

    function removerCupom() {
        appliedCoupon = null;
        couponInputValue = "";
        couponMessage = "Cupom removido.";
        couponMessageType = "info";

        renderCart();
    }

    // ==========================================
    // 13.3. INVALIDAR CUPOM QUANDO O CARRINHO MUDA
    // ==========================================

    function invalidarCupomPorAlteracaoCarrinho() {
        if (!appliedCoupon) return;

        appliedCoupon = null;
        couponInputValue = "";
        couponMessage = "Carrinho alterado. Aplique o cupom novamente.";
        couponMessageType = "info";
    }

    // ==========================================
    // 14. ATUALIZAR EXIBIÇÃO DO CARRINHO
    // ==========================================

    function renderCart() {
        const count = cart.reduce(
            (sum, item) => sum + item.quantity,
            0
        );

        const {
            subtotal,
            desconto,
            frete,
            total
        } = calcularValoresCarrinho();

        if ($("cartCount")) {
            $("cartCount").textContent = count;
        }

        const cartTotal = $("cartTotal");

        if (cartTotal) {
            cartTotal.innerHTML = `
                <div class="cart-summary">

                    <div class="cart-summary-line">
                        <span>Subtotal</span>
                        <strong>${money(subtotal)}</strong>
                    </div>

                    ${appliedCoupon ? `
                        <div class="cart-summary-line">
                            <span>
                                🏷️ Cupom ${escapeHTML(appliedCoupon.code)}
                            </span>

                            <strong style="color:#16a34a">
                                - ${money(desconto)}
                            </strong>
                        </div>
                    ` : ""}

                    <div class="cart-summary-line">
                        <span>Frete</span>
                        <strong>
                            ${frete === 0 ? "Grátis" : money(frete)}
                        </strong>
                    </div>

                    <div class="cart-summary-line cart-grand-total">
                        <span>Total</span>
                        <strong>${money(total)}</strong>
                    </div>

                    <div class="coupon-area">

                        <label for="couponCode">
                            🏷️ Tem um cupom de desconto?
                        </label>

                        <div class="coupon-controls">

                            <input
                                type="text"
                                id="couponCode"
                                placeholder="Digite seu cupom"
                                value="${escapeHTML(couponInputValue)}"
                                ${validatingCoupon ? "disabled" : ""}
                                style="text-transform:uppercase"
                            >

                            ${appliedCoupon ? `
                                <button
                                    type="button"
                                    id="removeCouponButton"
                                >
                                    Remover
                                </button>
                            ` : `
                                <button
                                    type="button"
                                    id="applyCouponButton"
                                    ${validatingCoupon ? "disabled" : ""}
                                >
                                    ${validatingCoupon ? "Validando..." : "Aplicar"}
                                </button>
                            `}

                        </div>

                        ${couponMessage ? `
                            <p
                                class="coupon-message"
                                style="
                                    color:${
                                        couponMessageType === "success"
                                            ? "#16a34a"
                                            : couponMessageType === "error"
                                                ? "#e32636"
                                                : "#888"
                                    };
                                    margin-top:8px;
                                    font-size:13px;
                                "
                            >
                                ${escapeHTML(couponMessage)}
                            </p>
                        ` : ""}

                    </div>

                </div>
            `;
        }

        const cartItems = $("cartItems");

        if (!cartItems) return;

        cartItems.innerHTML = cart.length
            ? cart.map(item => `
                <div class="cart-item">

                    <div>
                        <strong>${escapeHTML(item.name)}</strong>

                        <small>${money(item.price)} cada</small>

                        <div class="quantity">
                            <button
                                type="button"
                                data-minus="${escapeHTML(item.id)}"
                            >−</button>

                            <span>${item.quantity}</span>

                            <button
                                type="button"
                                data-plus="${escapeHTML(item.id)}"
                            >+</button>
                        </div>
                    </div>

                    <div class="cart-item-side">
                        <strong>
                            ${money(item.price * item.quantity)}
                        </strong>

                        <button
                            type="button"
                            class="remove-item"
                            data-remove="${escapeHTML(item.id)}"
                        >
                            Remover
                        </button>
                    </div>

                </div>
            `).join("")
            : '<p class="cart-empty">Seu carrinho está vazio.</p>';
    }

    // ==========================================
    // 15. ADICIONAR E REMOVER PRODUTOS
    // ==========================================

    function addToCart(id) {
        const product = products.find(
            item => String(item.id) === String(id)
        );

        if (!product) {
            console.error("Produto não encontrado:", id);
            return;
        }

        const existing = cart.find(
            item => String(item.id) === String(id)
        );

        if (existing) {
            existing.quantity++;
        } else {
            cart.push({
                ...product,
                price: product.finalPrice,
                quantity: 1
            });
        }

        invalidarCupomPorAlteracaoCarrinho();

        salvarCarrinho();
        renderCart();
        openCart();
    }

    function changeQuantity(id, amount) {
        const item = cart.find(
            product => String(product.id) === String(id)
        );

        if (!item) return;

        item.quantity += amount;

        if (item.quantity <= 0) {
            removeItem(id);
            return;
        }

        invalidarCupomPorAlteracaoCarrinho();

        salvarCarrinho();
        renderCart();
    }

    function removeItem(id) {
        cart = cart.filter(
            item => String(item.id) !== String(id)
        );

        invalidarCupomPorAlteracaoCarrinho();

        salvarCarrinho();
        renderCart();
    }

    // ==========================================
    // 16. ABRIR E FECHAR CARRINHO
    // ==========================================

    function openCart() {
        const drawer = $("cartDrawer");
        const overlay = $("cartOverlay");

        if (drawer) drawer.classList.add("active");
        if (overlay) overlay.classList.add("active");

        renderCart();
    }

    function closeCart() {
        const drawer = $("cartDrawer");
        const overlay = $("cartOverlay");

        if (drawer) drawer.classList.remove("active");
        if (overlay) overlay.classList.remove("active");
    }

    // ==========================================
    // 17. CONSULTA AUTOMÁTICA DE CEP - VIACEP
    // ==========================================

    async function buscarEnderecoPorCep() {
        const cepInput = $("deliveryCep");
        const message = $("cepMessage");

        if (!cepInput || !message) return;

        const cep = cepInput.value.replace(/\D/g, "");

        if (cep.length !== 8) {
            message.textContent =
                "Digite um CEP válido com 8 números.";
            message.style.color = "#e32636";
            return;
        }

        message.textContent = "Buscando endereço...";
        message.style.color = "";

        try {
            const response = await fetch(
                `https://viacep.com.br/ws/${cep}/json/`
            );

            if (!response.ok) {
                throw new Error("Falha na consulta do CEP.");
            }

            const data = await response.json();

            if (data.erro) {
                throw new Error("CEP não encontrado.");
            }

            $("deliveryStreet").value = data.logradouro || "";
            $("deliveryNeighborhood").value = data.bairro || "";
            $("deliveryCity").value = data.localidade || "";
            $("deliveryState").value = data.uf || "";

            message.textContent =
                "Endereço encontrado com sucesso!";
            message.style.color = "#16a34a";

        } catch (error) {
            console.error("Erro ao buscar CEP:", error);

            if ($("deliveryStreet")) $("deliveryStreet").value = "";
            if ($("deliveryNeighborhood")) $("deliveryNeighborhood").value = "";
            if ($("deliveryCity")) $("deliveryCity").value = "";
            if ($("deliveryState")) $("deliveryState").value = "";

            message.textContent =
                error.message || "Não foi possível consultar o CEP.";

            message.style.color = "#e32636";
        }
    }



    // ==========================================
    // 18. FINALIZAR PEDIDO PELO WHATSAPP
    // COM REGISTRO NO SUPABASE
    // ==========================================

    async function finalizarPedido() {
        if (!cart.length) {
            alert("Seu carrinho está vazio.");
            return;
        }

        const cep = $("deliveryCep")?.value.trim() || "";
        const rua = $("deliveryStreet")?.value.trim() || "";
        const bairro = $("deliveryNeighborhood")?.value.trim() || "";
        const cidade = $("deliveryCity")?.value.trim() || "";
        const estado = $("deliveryState")?.value.trim() || "";
        const numero = $("deliveryNumber")?.value.trim() || "";
        const complemento = $("deliveryComplement")?.value.trim() || "";

        if (
            cep.replace(/\D/g, "").length !== 8 ||
            !rua ||
            !bairro ||
            !cidade ||
            !estado
        ) {
            alert(
                "Informe um CEP válido e busque o endereço antes de continuar."
            );
            $("deliveryCep")?.focus();
            return;
        }

        if (!numero) {
            alert("Informe o número do endereço de entrega.");
            $("deliveryNumber")?.focus();
            return;
        }

        const checkoutButton = $("checkoutButton");

        if (checkoutButton?.disabled) return;

        if (checkoutButton) {
            checkoutButton.disabled = true;
            checkoutButton.textContent = "REGISTRANDO PEDIDO...";
        }

        // Abre uma janela para evitar bloqueio do WhatsApp
        const whatsappWindow = window.open("about:blank", "_blank");

        try {
            const phone = "5511969563141";

            const {
                subtotal,
                desconto,
                frete,
                total
            } = calcularValoresCarrinho();

            // Dados do cliente
            const customerData = {
                cep,
                street: rua,
                number: numero,
                neighborhood: bairro,
                city: cidade,
                state: estado,
                complement: complemento
            };

            // Produtos do pedido
            const orderItems = cart.map(item => ({
                product_id: String(item.id),
                name: String(item.name),
                price: Number(item.price),
                quantity: Number(item.quantity),
                total: Number(item.price * item.quantity)
            }));

            // =====================================
            // REGISTRAR PEDIDO NO SUPABASE
            // =====================================

            const { data, error } = await supabaseClient.rpc(
                "create_delivery_order",
                {
                    p_order: {
                        customer_data: customerData,
                        items: orderItems,
                        subtotal,
                        discount: desconto,
                        shipping: frete,
                        total,
                        coupon_code: appliedCoupon?.code || null
                    }
                }
            );

            if (error) throw error;

            if (
                !data?.success ||
                !data?.order_number ||
                !data?.created_at
            ) {
                throw new Error(
                    "O Supabase não retornou os dados de identificação do pedido."
                );
            }

            // =====================================
            // IDENTIFICAÇÃO DO PEDIDO
            // =====================================

            const orderNumber = data.order_number;

            const orderDate = new Date(data.created_at)
                .toLocaleString("pt-BR", {
                    timeZone: "America/Sao_Paulo",
                    day: "2-digit",
                    month: "2-digit",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit"
                });

            // =====================================
            // EMOJIS POR CÓDIGO UNICODE
            // Evita problemas de codificação
            // =====================================

            const emoji = {
                paw: String.fromCodePoint(0x1F43E),
                bag: String.fromCodePoint(0x1F6CD),
                tag: String.fromCodePoint(0x1F3F7),
                calendar: String.fromCodePoint(0x1F4C5),
                package: String.fromCodePoint(0x1F4E6),
                money: String.fromCodePoint(0x1F4B0),
                gift: String.fromCodePoint(0x1F381),
                truck: String.fromCodePoint(0x1F69A),
                card: String.fromCodePoint(0x1F4B3),
                pin: String.fromCodePoint(0x1F4CD),
                mail: String.fromCodePoint(0x1F4EE),
                house: String.fromCodePoint(0x1F3E0),
                number: String.fromCodePoint(0x1F522),
                city: String.fromCodePoint(0x1F306),
                note: String.fromCodePoint(0x1F4DD),
                prayer: String.fromCodePoint(0x1F64F),
                smile: String.fromCodePoint(0x1F60A),
                party: String.fromCodePoint(0x1F389),
                heart: String.fromCodePoint(0x1F49A)
            };

            // =====================================
            // PRODUTOS
            // =====================================

            const productLines = orderItems.map(item =>
                `${emoji.paw} ${item.quantity}x ${item.name} — ${money(item.total)}`
            );

            // =====================================
            // MENSAGEM DO WHATSAPP
            // =====================================

            const message = [
                `${emoji.paw} *PARA'NÁ PETSHOP*`,
                "━━━━━━━━━━━━━━━━━━━━",
                "",
                `${emoji.bag} *NOVO PEDIDO*`,
                `${emoji.tag} *PEDIDO: #${orderNumber}*`,
                `${emoji.calendar} Data: ${orderDate}`,
                "",
                `${emoji.package} *PRODUTOS DO PEDIDO*`,
                ...productLines,
                "",
                "━━━━━━━━━━━━━━━━━━━━",
                `${emoji.pin} *DADOS DE ENTREGA*`,
                `${emoji.mail} CEP: ${cep}`,
                `${emoji.house} Rua: ${rua}`,
                `${emoji.number} Número: ${numero}`,
                `${emoji.pin} Bairro: ${bairro}`,
                `${emoji.city} Cidade: ${cidade} - ${estado}`,
                complemento
                    ? `${emoji.note} Complemento: ${complemento}`
                    : "",
                "",
                "━━━━━━━━━━━━━━━━━━━━",
                `${emoji.money} *RESUMO DO PEDIDO*`,
                `Subtotal: ${money(subtotal)}`,
                appliedCoupon
                    ? `${emoji.tag} Cupom: ${appliedCoupon.code}`
                    : "",
                appliedCoupon
                    ? `${emoji.gift} Desconto: -${money(desconto)}`
                    : "",
                `${emoji.truck} Frete: ${
                    frete === 0
                        ? `GRÁTIS ${emoji.party}`
                        : money(frete)
                }`,
                `${emoji.card} *TOTAL: ${money(total)}*`,
                "━━━━━━━━━━━━━━━━━━━━",
                "",
                `${emoji.prayer} Obrigado por escolher a Para'Ná Petshop!`,
                `${emoji.heart} Aguarde a confirmação do seu pedido. ${emoji.smile}`
            ]
                .filter(Boolean)
                .join("\n");
            console.log("CODIFICAÇÃO:", document.characterSet);
            console.log("MENSAGEM ORIGINAL:", message);
            console.log("TEM CARACTERE CORROMPIDO:", message.includes("�"));
            console.log("MENSAGEM CODIFICADA:", encodeURIComponent(message));

            // =====================================
            // ABRIR WHATSAPP
            // =====================================

            const whatsappURL =
                `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;

            if (whatsappWindow && !whatsappWindow.closed) {
                whatsappWindow.location.href = whatsappURL;
            } else {
                window.location.href = whatsappURL;
            }

            console.log("Pedido registrado com sucesso:", {
                numero: orderNumber,
                data: orderDate,
                id: data.order_id
            });

        } catch (error) {
            console.error("Erro ao registrar pedido:", error);

            if (whatsappWindow && !whatsappWindow.closed) {
                whatsappWindow.close();
            }

            alert(
                "Não foi possível registrar seu pedido no sistema. " +
                "Tente novamente. Nenhuma mensagem foi enviada."
            );

        } finally {
            if (checkoutButton) {
                checkoutButton.disabled = false;
                checkoutButton.textContent = "FINALIZAR PEDIDO";
            }
        }
    }



    // ==========================================
    // 19. EVENTOS GERAIS
    // ==========================================

    // Delegação de eventos para elementos
    // carregados posteriormente pelos includes.

    document.addEventListener("click", event => {

        const addButton = event.target.closest("[data-add]");

        if (addButton) {
            addToCart(addButton.dataset.add);
            return;
        }

        const plusButton = event.target.closest("[data-plus]");

        if (plusButton) {
            changeQuantity(plusButton.dataset.plus, 1);
            return;
        }

        const minusButton = event.target.closest("[data-minus]");

        if (minusButton) {
            changeQuantity(minusButton.dataset.minus, -1);
            return;
        }

        const removeButton = event.target.closest("[data-remove]");

        if (removeButton) {
            removeItem(removeButton.dataset.remove);
            return;
        }

        const filterButton = event.target.closest("[data-filter]");

        if (filterButton) {
            filter = filterButton.dataset.filter;

            document.querySelectorAll("[data-filter]").forEach(item => {
                item.classList.toggle("active", item === filterButton);
            });

            renderCatalogProducts();
            return;
        }

        if (event.target.closest("#cartButton")) {
            event.preventDefault();
            openCart();
            return;
        }

        if (event.target.closest("#closeCart")) {
            closeCart();
            return;
        }

        if (event.target.closest("#cartOverlay")) {
            closeCart();
            return;
        }

        if (event.target.closest("#searchCepButton")) {
            event.preventDefault();
            buscarEnderecoPorCep();
            return;
        }

        if (event.target.closest("#searchButton")) {
            event.preventDefault();
            $("searchInput")?.focus();
            atualizarBusca();
            return;
        }

        // Aplicar cupom.
        if (event.target.closest("#applyCouponButton")) {
            event.preventDefault();
            aplicarCupom();
            return;
        }

        // Remover cupom.
        if (event.target.closest("#removeCouponButton")) {
            event.preventDefault();
            removerCupom();
            return;
        }

        if (event.target.closest("#checkoutButton")) {
            event.preventDefault();
            finalizarPedido();
        }
    });

    // ==========================================
    // 19.1. EVENTOS DE DIGITAÇÃO
    // ==========================================

    document.addEventListener("input", event => {

        if (event.target.matches("#couponCode")) {
            couponInputValue = event.target.value.toUpperCase();
            return;
        }

        if (event.target.matches("#searchInput")) {
            search = normalize(event.target.value);
            atualizarBusca();
            return;
        }

        if (event.target.matches("#deliveryCep")) {
            let cep = event.target.value
                .replace(/\D/g, "")
                .slice(0, 8);

            if (cep.length > 5) {
                cep = cep.replace(
                    /^(\d{5})(\d{1,3})$/,
                    "$1-$2"
                );
            }

            event.target.value = cep;
        }
    });

    // ==========================================
    // 19.2. ORDENAÇÃO DO CATÁLOGO
    // ==========================================

    document.addEventListener("change", event => {
        if (event.target.matches("#sortProducts")) {
            sort = event.target.value;
            renderCatalogProducts();
        }
    });

    // ==========================================
    // 19.3. EVENTO DOS INCLUDES
    // ==========================================

    document.addEventListener("includesLoaded", () => {
        renderCart();
    });

    // ==========================================
    // 20. INICIALIZAÇÃO
    // ==========================================

    renderCart();

    if (isHome) {
        console.log("Para'Ná Petshop: iniciando página inicial.");
        loadHomeProducts();
    } else {
        console.log(
            `Para'Ná Petshop: iniciando catálogo ${catalogSlug}.`
        );
        loadCatalogProducts();
    }

})();
