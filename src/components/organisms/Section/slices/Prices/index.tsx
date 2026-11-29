import Product from "../../../../molecules/Product";
import Style from './prices.module.scss';

const Prices = (props: {intro?: string, products: any[]}) => {
    const {intro, products} = props;
    return <section className={Style['root']} id="prices">
        <h2 className="do-text-xl">Three ways to work together</h2>
        {intro && <p className={Style['do_intro']}>{intro}</p>}
        <ul className={Style['do_grid']}>
            {products.map(product => {
                switch (product._type) {
                    case "custom":
                        
                        return <Product type="custom" name="CUSTOM" content={product.content}/>
                
                    default:
                        return product && product?._type === 'product' && <Product type={product.model ? product.model : product._type} prices={product.price} name={product.name} quantity={product.quantity} features={product.features} exclusions={product.exclusions} whoFor={product.whoFor} timeline={product.timeline}/>
                }
                
            })}
        </ul>
    </section>
}

export default Prices;
