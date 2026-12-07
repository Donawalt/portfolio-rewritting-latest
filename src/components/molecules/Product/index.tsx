import Button from '../../atoms/Button/index';
import { bookingUri } from '../../../config/site';
import Tag from '../../atoms/Tag/index.';
import Style from './product.module.scss';

/** USD is the price of truth; eur is a rounded display approximation. */
const formatPrice = (value: number) => new Intl.NumberFormat('en-US').format(value);

/** Green check dot, no blur filter (duplicate SVG ids were leaking between cards). */
const Check = () => (

    <svg className={Style['do_check']} width="26" height="26" viewBox="0 0 26 26" fill="none" xmlns="http://www.w3.org/2000/svg">
        <g filter="url(#filter0_f_2358_557)">
            <circle cx="13" cy="13" r="9" fill="#6AC224" />
        </g>
        <circle cx="13" cy="13" r="6" fill="#42FF00" />
        <defs>
            <filter id="filter0_f_2358_557" x="0" y="0" width="26" height="26" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
                <feFlood flood-opacity="0" result="BackgroundImageFix" />
                <feBlend mode="normal" in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
                <feGaussianBlur stdDeviation="2" result="effect1_foregroundBlur_2358_557" />
            </filter>
        </defs>
    </svg>

);

/**
 * Features are written as "Lead-in: detail". Split on the first colon so each
 * line reads as a scannable mini-title with a quiet explanation under it.
 */
const Feature = ({ text }: { text: string }) => {
    const i = text.indexOf(':');
    const lead = i > -1 ? text.slice(0, i) : null;
    const detail = i > -1 ? text.slice(i + 1).trim() : null;

    return (
        <li className={Style['do_feature']}>
            <Check />
            <p>
                <strong>{lead ?? text}</strong>
                {detail ? <span>{detail}</span> : null}
            </p>
        </li>
    );
}

const Custom = ({ content }) => {
    return <div className={Style["root"] + ` ${Style['do_custom']}`}>
        <h3>CUSTOM</h3>
        <p>{content}</p>
        <div className={Style["do_cta"]}>
            <Button type="link" href={bookingUri("Quote: Custom project")} data-umami-event="cta-quote">Get in Touch</Button>
        </div>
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

            <h3 className={Style["do_name"]}>{name}</h3>

            <div className={Style["do_prices"]}>
                <p className={Style["do_price_label"]}>Starting at</p>
                <p className={Style["do_price_main"]}>
                    ${formatPrice(prices.usd)}
                    {isMonthly && <span className={Style["do_price_unit"]}> / month</span>}
                </p>
                <p className={Style["do_price_meta"]}>
                    ≈ €{formatPrice(prices.eur)}{timeline && ` · ${timeline}`}
                </p>
            </div>

            {whoFor && <p className={Style["do_who"]}>{whoFor}</p>}

            {features?.length > 0 && (
                <div className={Style["do_block"]}>
                    <p className={Style["do_block_title"]}>What's included</p>
                    <ul>
                        {features.map((el, i) => <Feature key={i} text={el} />)}
                    </ul>
                </div>
            )}

            {exclusions?.length > 0 && (
                <div className={Style["do_block"]}>
                    <p className={Style["do_block_title"]}>Not included</p>
                    <p className={Style["do_exclusions"]}>
                        {exclusions.join(" · ")}
                    </p>
                </div>
            )}

            <div className={Style["do_cta"]}>
                <Button type="link" href={bookingUri(`Quote: ${name}`)} data-umami-event="cta-quote">Get in Touch</Button>
            </div>
        </div>
    )
}

export default Product;
