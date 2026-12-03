alter table public.cards
  drop constraint cards_communicator_check,
  add constraint cards_communicator_check check (
    cardinality(communicator) <= 13
    and communicator <@ array[
      'pain', 'drink', 'toilet', 'home', 'parent', 'loud', 'exit',
      'scared', 'tired', 'yes', 'no', 'wait', 'help'
    ]::text[]
  );
