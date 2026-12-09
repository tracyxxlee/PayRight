/**
 * Price Calculator - 計算商品特價金額
 * 支援各種特價活動規則
 */

class PriceCalculator {
    constructor() {
        // 定義特價類型
        this.PROMOTION_TYPES = {
            NONE: 'none',
            BUY_ONE_GET_ONE: 'buy_one_get_one',
            BUY_TWO_GET_ONE: 'buy_two_get_one',
            SECOND_HALF: 'second_half',
            BULK_DISCOUNT: 'bulk_discount',
            CUSTOM_SUBTOTAL: 'custom_subtotal'
        };

        // 特價類型名稱對照
        this.PROMOTION_NAMES = {
            'none': '無特價',
            'buy_one_get_one': '買一送一',
            'buy_two_get_one': '買二送一',
            'second_half': '第二件半價',
            'bulk_discount': 'X個Y元',
            'custom_subtotal': '自訂小計'
        };
    }

    /**
     * 計算商品小計
     * @param {Object} product - 商品物件
     * @returns {number} 小計金額
     */
    calculateSubtotal(product) {
        // 如果有自訂小計，直接使用
        if (product.promotion === this.PROMOTION_TYPES.CUSTOM_SUBTOTAL
            && product.customSubtotal !== null && product.customSubtotal !== undefined) {
            return product.customSubtotal;
        }

        const { price, quantity, promotion } = product;

        // 根據特價類型計算
        let subtotal = 0;

        switch (promotion) {
            case this.PROMOTION_TYPES.NONE:
                subtotal = this._calculateNormal(price, quantity);
                break;
            case this.PROMOTION_TYPES.BUY_ONE_GET_ONE:
                subtotal = this._calculateBuyOneGetOne(price, quantity);
                break;
            case this.PROMOTION_TYPES.BUY_TWO_GET_ONE:
                subtotal = this._calculateBuyTwoGetOne(price, quantity);
                break;
            case this.PROMOTION_TYPES.SECOND_HALF:
                subtotal = this._calculateSecondHalf(price, quantity);
                break;
            case this.PROMOTION_TYPES.BULK_DISCOUNT:
                subtotal = this._calculateBulkDiscount(product);
                break;
            default:
                globalThis.errorReporter?.report(
                    'PriceCalculator.calculateSubtotal',
                    { promotion, price, quantity },
                    new Error('未知的特價類型'),
                    { silent: true }
                );
                subtotal = this._calculateNormal(price, quantity);
        }

        return Math.round(subtotal); // 四捨五入到整數
    }

    /**
     * 無特價：數量 × 單價
     */
    _calculateNormal(price, quantity) {
        return price * quantity;
    }

    /**
     * 買一送一：Math.ceil(數量 / 2) × 單價
     * 範例：
     * - 1件 → 付1件 = 1 × 價格
     * - 2件 → 付1件 = 1 × 價格
     * - 3件 → 付2件 = 2 × 價格
     * - 4件 → 付2件 = 2 × 價格
     */
    _calculateBuyOneGetOne(price, quantity) {
        const payFor = Math.ceil(quantity / 2);
        return price * payFor;
    }

    /**
     * 買二送一：每滿 3 件付 2 件，剩下的件數照單價付。
     * 1 件付 1 件、2 件付 2 件、4 件付 3 件。
     */
    _calculateBuyTwoGetOne(price, quantity) {
        const fullGroups = Math.floor(quantity / 3);
        const remainder = quantity % 3;
        const payFor = fullGroups * 2 + remainder;
        return price * payFor;
    }

    /**
     * 第二件半價：第二件為原價的 50%
     * 範例：
     * - 1件 → 1 × 價格
     * - 2件 → 1 × 價格 + 0.5 × 價格 = 1.5 × 價格
     * - 3件 → 1 × 價格 + 0.5 × 價格 + 1 × 價格 = 2.5 × 價格
     * - 4件 → 2組 = 3 × 價格
     */
    _calculateSecondHalf(price, quantity) {
        return this._calculateSecondDiscount(price, quantity, 0.5);
    }

    /**
     * 第二件折扣（通用）
     * @param {number} price - 單價
     * @param {number} quantity - 數量
     * @param {number} discount - 第二件相對原價的比例（0.5 = 原價的 50%）
     */
    _calculateSecondDiscount(price, quantity, discount) {
        const pairs = Math.floor(quantity / 2); // 完整的配對數
        const remaining = quantity % 2; // 剩餘的單件

        // 每組 = 1件原價 + 1件折扣價
        const pairPrice = price * (1 + discount);
        const total = pairs * pairPrice + remaining * price;

        return total;
    }

    /**
     * 計算X個Y元優惠
     * @param {Object} product - 商品物件，包含 bulkQuantity, bulkPrice, quantity
     * @returns {number} 計算後的金額
     */
    _calculateBulkDiscount(product) {
        const { quantity, bulkQuantity, bulkPrice, price } = product;

        if (!bulkQuantity || !bulkPrice || bulkQuantity <= 0 || bulkPrice <= 0) {
            globalThis.errorReporter?.report(
                'PriceCalculator._calculateBulkDiscount',
                { quantity, bulkQuantity, bulkPrice },
                new Error('無效的X個Y元設定'),
                { silent: true }
            );
            return this._calculateNormal(price, quantity);
        }

        // 計算完整的X個Y元組數
        const fullGroups = Math.floor(quantity / bulkQuantity);
        // 剩餘的單件數
        const remaining = quantity % bulkQuantity;

        // 完整組的金額 + 剩餘單件的原價
        return fullGroups * bulkPrice + remaining * price;
    }

    /**
     * 取得特價類型名稱
     */
    getPromotionName(promotionType, product = null) {
        if (promotionType === this.PROMOTION_TYPES.BULK_DISCOUNT
            && product
            && product.bulkQuantity
            && product.bulkPrice != null) {
            return `${product.bulkQuantity}個${product.bulkPrice}元`;
        }
        return this.PROMOTION_NAMES[promotionType] || '未知';
    }
}

// Create global price calculator instance
const priceCalculator = new PriceCalculator();
