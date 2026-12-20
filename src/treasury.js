// Two adapters, never blend a browser save into a paid account. A connected
// provider returns its last confirmed snapshot synchronously. It must reconcile
// with the server after a purchase, cancellation or reconnect before resolving.
export function treasury(local, provider = null) {
  let pending = false;
  function snapshot() {
    if (!provider) return { earned: local.balance(), paid: 0, packs: [], owned: null };
    const data = provider.snapshot();
    if (
      ![data.earned, data.paid, data.earned + data.paid].every(
        (n) => Number.isSafeInteger(n) && n >= 0,
      ) ||
      !Array.isArray(data.owned) ||
      !Array.isArray(data.packs)
    )
      throw Error('Invalid account response');
    return data;
  }
  async function request(action) {
    if (pending) return false;
    pending = true;
    try {
      return await action();
    } catch {
      return false;
    } finally {
      pending = false;
    }
  }
  return {
    snapshot,
    balance() {
      const { earned, paid } = snapshot();
      return earned + paid;
    },
    get pending() {
      return pending;
    },
    topUp(packId) {
      if (!provider || !snapshot().packs.some((p) => p.id === packId)) return false;
      // The provider initiates checkout for the SKU. No client credit operation.
      return request(async () => (await provider.checkout(packId)) === true);
    },
    redeem(items, price) {
      if (!items.length || !Number.isSafeInteger(price) || price <= 0 || this.balance() < price)
        return false;
      if (!provider) return local.spend(price);
      // The server owns prices, purchase deduplication, debit and item grant.
      // revision prevents a stale quote being redeemed at a different price.
      const { revision } = snapshot();
      return request(async () => {
        if (!(await provider.redeem([...new Set(items)], revision))) return false;
        const confirmed = snapshot();
        return items.every((id) => confirmed.owned.includes(id));
      });
    },
  };
}

export function attachPurse(shop, wallet, tr, fmt, testMode, refresh) {
  const trigger = shop.querySelector('.bd-purse');
  const dialog = document.createElement('dialog');
  dialog.id = 'purseDialog';
  dialog.setAttribute('aria-labelledby', 'purseTitle');
  shop.append(dialog);
  function render(status) {
    const { earned, paid, packs } = wallet.snapshot();
    dialog.innerHTML = `<h2 id="purseTitle">${tr('Akçe Kesesi', 'Coin purse')}</h2>
      <div class="balances">
        <span>${testMode ? tr('Deneme akçesi', 'Test coins') : tr('Kazanılan', 'Earned')}</span><b>${fmt(earned)}</b>
        <span>${tr('Satın alınan', 'Purchased')}</span><b>${fmt(paid)}</b>
        <span>${tr('Toplam', 'Total')}</span><b>${fmt(earned + paid)}</b>
      </div><p role="status"></p>`;
    dialog.querySelector('p').textContent =
      status ||
      (packs.length
        ? tr('Akçe paketi seç', 'Choose a coin pack')
        : tr(
            'Seferlerde akçe topla, ferman ödüllerini al. Akçe satışı şu anda kapalı.',
            'Collect coins on runs and claim decree rewards. Coin sales are currently closed.',
          ));
    for (const pack of packs) {
      const b = document.createElement('button');
      b.textContent = fmt(pack.coins) + tr(' akçe · ', ' coins · ') + pack.displayPrice;
      b.onclick = async () => {
        if (wallet.pending) return;
        dialog.querySelectorAll('button').forEach((button) => (button.disabled = true));
        const ok = await wallet.topUp(pack.id);
        refresh();
        render(
          ok
            ? tr('Kese güncellendi', 'Balance updated')
            : tr('İşlem tamamlanmadı', 'Order not completed'),
        );
      };
      dialog.append(b);
    }
    const done = document.createElement('button');
    done.className = 'purse-return';
    done.textContent = tr('Bedestene dön', 'Back to the Bazaar');
    done.onclick = () => dialog.close();
    dialog.append(done);
  }
  trigger.onclick = () => {
    render();
    dialog.showModal();
  };
  dialog.oncancel = (e) => {
    if (wallet.pending) e.preventDefault();
  };
  return dialog;
}
