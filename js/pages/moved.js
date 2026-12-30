// The old product address was /product.html?id=…
export default function moved() {
  location.replace(`/product/${location.search}`);
}
