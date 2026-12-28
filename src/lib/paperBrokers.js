/* ====================================================================
   PAPER BROKERS (for tests only)
   --------------------------------------------------------------------
   The public brokers, as bad as they can be: messages get lost or come
   late, machines are deaf, connections break off (then the broker says
   the client's last word), and nothing is stored. They stand in for the
   library: vi.mock("mqtt", () => import("./paperBrokers.js"))
   ==================================================================== */

/**
 * What goes wrong: `down` = addresses that can't be reached, `delay` = how late (ms) an address passes things on,
 * `lose(url, topic, payload)` = this one gets lost, `meet(client)` = somebody has just been put through. And `clients` =
 * everybody who has ever called. (With `deaf` it hears nothing, with `mute` nobody hears it.)
 */
export const net = {};

/** Everything is well again, and nobody is there. */
export const mend = () => Object.assign(net, { clients: [], down: new Set(), delay: {}, lose: null, meet: null });

export default {
  connect(url, options) {
    const handlers = {};
    const emit = (name, ...args) => (handlers[name] || []).forEach((fn) => fn(...args));
    const deliver = (topic, text) => {
      if (net.lose?.(url, topic, text)) return;
      const to = net.clients.filter((c) => c.url === url && c.connected && !c.deaf && c.topics.includes(topic));
      const arrive = () => to.forEach((c) => c.connected && c.emit("message", topic, text, { retain: false }));
      if (net.delay[url]) setTimeout(arrive, net.delay[url]);
      else arrive();
    };
    const gone = () => {
      const was = client.connected;
      client.connected = false;
      if (was && options.will) deliver(options.will.topic, options.will.payload);
    };
    const client = {
      url,
      options,
      emit,
      connected: false,
      topics: [],
      said: [],
      on: (name, fn) => (handlers[name] ||= []).push(fn),
      subscribe(topics, _opts, done) {
        client.topics = topics;
        setTimeout(() => done(null), 5);
      },
      publish(topic, text) {
        if (!client.connected) return;
        client.said.push([topic.split("/").pop(), text]);
        if (!client.mute) deliver(topic, text);
      },
      end(force) {
        client.ended = true;
        if (force) gone();
        client.connected = false;
      },
      cut() {
        gone();
        emit("close");
      },
    };
    net.clients.push(client);
    setTimeout(() => {
      if (client.ended) return;
      if (net.down.has(url)) return client.cut();
      net.meet?.(client);
      client.connected = true;
      emit("connect");
    }, 5);
    return client;
  },
};
