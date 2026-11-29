import Button from '../../atoms/Button/index';
import Tag from '../../atoms/Tag/index.';
import Style from './product.module.scss';

/** USD is the price of truth; eur is a rounded display approximation. */
const formatPrice = (value: number) => new Intl.NumberFormat('en-US').format(value);

const Custom = ({ content }) => {
    return <div className={Style["root"] + ` ${Style['do_custom']}`}>
        <h3>CUSTOM</h3>
        <p>{content}</p>
        <Button type="link" href="mailto:contact@donaelwalter.com">Get in Touch</Button>
    </div>
}

const Product = (props: { type: 'retainer' | 'physical' | 'digital' | 'offers' | string, name: string, prices?: any, features?: any[], exclusions?: string[], whoFor?: string, timeline?: string, cover?: any, quantity?: number, content?: string }) => {
    const { name, prices, features, exclusions, whoFor, timeline, type, quantity, content } = props;

    const tagValue = () => {
        switch (type) {
            case 'daily rate':
            case 'retainer':
            case 'offers':
                return quantity > 1 ? 'spots left' : 'spot left';

            default:
                return 'left';
        }
    }

    if (type === 'custom') {
        return <Custom content={content} />;
    }

    if (!prices) return null;

    const isMonthly = type === 'retainer';

    return (
        <div className={Style["root"]}>
            {quantity > 0 && (
                <div className={Style["do_tag"]}><Tag type='nj'>{quantity} {tagValue()}</Tag></div>
            )}
            <h3 className='do-text-l'>{name}</h3>
            <div className={Style["do_prices"]}>
                <p className={Style["do_price_main"]}>Starting at ${formatPrice(prices.usd)}{isMonthly && " / month"}</p>
                <p className={Style["do_price_approx"]}>≈ €{formatPrice(prices.eur)}</p>
                {timeline && <p className={Style["do_timeline"]}>{timeline}</p>}
            </div>
            {whoFor && <p className={Style["do_who"]}>{whoFor}</p>}
            <ul>
                {features?.map(el => <li><svg width="26" height="26" viewBox="0 0 26 26" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <g filter="url(#filter0_f_2034_238)">
                        <circle cx="13" cy="13" r="9" fill="#6AC224" />
                    </g>
                    <circle cx="13" cy="13" r="6" fill="#42FF00" />
                    <defs>
                        <filter id="filter0_f_2034_238" x="0" y="0" width="26" height="26" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
                            <feFlood flood-opacity="0" result="BackgroundImageFix" />
                            <feBlend mode="normal" in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
                            <feGaussianBlur stdDeviation="2" result="effect1_foregroundBlur_2034_238" />
                        </filter>
                    </defs>
                </svg>
                    {el}</li>)}
            </ul>
            {exclusions?.length > 0 && (
                <div className={Style["do_exclusions"]}>
                    <p className={Style["do_exclusions_title"]}>Not included</p>
                    <ul>
                        {exclusions.map((el, i) => <li key={i}>{el}</li>)}
                    </ul>
                </div>
            )}
            <Button type="link" href="mailto:contact@donaelwalter.com">Get in Touch</Button>
        </div>
    )
}

export default Product;
