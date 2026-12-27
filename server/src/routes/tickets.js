import { Router } from 'express';
import { createTicket, getTicket, listTicketsForUser, deleteTicket } from '../services/ticketService.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.post('/', requireAuth, (req, res) => {
  const { selections } = req.body;
  if (!Array.isArray(selections) || selections.length === 0) {
    return res.status(400).json({ error: 'A non-empty selections array is required' });
  }
  const ticket = createTicket({ userId: req.user.id, selections });
  res.status(201).json({ ticket });
});

router.get('/:id', requireAuth, (req, res) => {
  const ticket = getTicket(req.params.id);
  if (!ticket) return res.status(404).json({ error: 'Ticket not found' });
  if (String(ticket.userId) !== String(req.user.id)) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  res.json({ ticket });
});

router.get('/', requireAuth, (req, res) => {
  res.json({ tickets: listTicketsForUser(req.user.id) });
});

router.delete('/:id', requireAuth, (req, res) => {
  const ticket = getTicket(req.params.id);
  if (ticket && String(ticket.userId) !== String(req.user.id)) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  const deleted = deleteTicket(req.params.id);
  if (!deleted) return res.status(404).json({ error: 'Ticket not found' });
  res.status(204).send();
});

export default router;
