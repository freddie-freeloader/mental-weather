module Letters exposing (Model, Msg(..), Phase, applyFile, applyOpen, applyShare, applyStatus, boot, due, opens, receiveOffer, sharedView, update, view, waiting)

import Html exposing (Html, article, button, div, form, h2, h3, h4, input, label, p, section, span, text, textarea)
import Html.Attributes exposing (accept, attribute, checked, class, disabled, for, id, maxlength, placeholder, readonly, rows, type_, value)
import Html.Events exposing (onCheck, onClick, onInput, onSubmit)
import Intent
import Json.Encode as Encode
import PansyMark
import World exposing (Kept, OpenedLetter, SealedLetter, Shared, Snapshot)


type alias Phase =
    { phase : String, body : String, kept : Bool }


type alias Offer =
    { until : String, fits : Bool, link : String, canShare : Bool, note : String }


type alias Model =
    { text : String
    , audience : String
    , lovedName : String
    , choice : String
    , date : String
    , dateSummary : String
    , attach : Bool
    , busy : Bool
    , status : String
    , offer : Maybe Offer
    , reading : Maybe String
    , opening : Maybe String
    , notice : String
    , pending : Maybe String
    , keptOpen : Maybe Shared
    , file : Maybe Shared
    }


type Msg
    = SetText String
    | Audience String
    | LovedName String
    | Choice String
    | SetDate String
    | Attach Bool
    | Seal
    | Open String
    | Read String
    | AskDelete String
    | CancelDelete
    | ConfirmDelete
    | Share
    | SaveFile
    | Keep Shared
    | OpenKept Shared
    | Dismiss
    | ReadWaiting String
    | Ignore


boot : String -> Model
boot tomorrow =
    { text = ""
    , audience = "self"
    , lovedName = ""
    , choice = "tomorrow-morning"
    , date = tomorrow
    , dateSummary = ""
    , attach = False
    , busy = False
    , status = ""
    , offer = Nothing
    , reading = Nothing
    , opening = Nothing
    , notice = ""
    , pending = Nothing
    , keptOpen = Nothing
    , file = Nothing
    }


applyStatus : String -> Bool -> Bool -> Model -> Model
applyStatus status busy clear model =
    { model
        | status = status
        , busy = busy
        , text =
            if clear then
                ""

            else
                model.text
        , attach =
            if clear then
                False

            else
                model.attach
    }


applyOffer : Offer -> Model -> Model
applyOffer offer model =
    { model | offer = Just offer, text = "", status = "", busy = False }


applyShare : String -> Model -> Model
applyShare note model =
    case model.offer of
        Just offer ->
            { model | offer = Just { offer | note = note } }

        Nothing ->
            model


applyOpen : String -> String -> Model -> Model
applyOpen id phase model =
    if phase == "opening" then
        { model | opening = Just id }

    else if phase == "opened" then
        { model | opening = Nothing, reading = Just id, notice = "" }

    else if phase == "early" then
        { model | opening = Nothing, notice = "This letter is still sealed. It can wait." }

    else
        { model | opening = Nothing, notice = "This letter can't open right now. It can wait. Try again later." }


applyFile : Maybe Shared -> Model -> Model
applyFile file model =
    { model | file = file }


applyKept : Bool -> String -> Model -> Model
applyKept saved tlock model =
    if saved then
        model

    else
        { model | notice = model.notice }


due : World.World -> Model -> List Shared
due world model =
    List.filterMap identity [ world.shared, model.file, model.keptOpen ]


update : World.World -> Msg -> Model -> ( Model, Maybe Encode.Value )
update world msg model =
    case msg of
        SetText value ->
            ( { model | text = value }, Nothing )

        Audience audience ->
            ( { model | audience = audience, offer = Nothing, attach = if audience == "loved" then False else model.attach }, Nothing )

        LovedName value ->
            ( { model | lovedName = String.left 80 value }, Nothing )

        Choice choice ->
            ( { model | choice = choice }, Nothing )

        SetDate value ->
            ( { model | choice = "date", date = value }, Just (Intent.tag "describeDate" [ ( "date", Encode.string value ) ]) )

        Attach on ->
            ( { model | attach = on }, Nothing )

        Seal ->
            ( { model | busy = True, status = "Sealing…" }
            , Just
                (Intent.tag "seal"
                    [ ( "body", Encode.string model.text )
                    , ( "audience", Encode.string model.audience )
                    , ( "lovedName", Encode.string model.lovedName )
                    , ( "choice", Encode.string model.choice )
                    , ( "date", Encode.string model.date )
                    , ( "attach", Encode.bool model.attach )
                    ]
                )
            )

        Open id ->
            ( { model | opening = Just id }, Just (Intent.tag "openLetter" [ ( "id", Encode.string id ) ]) )

        Read id ->
            ( { model | reading = Just id }, Nothing )

        AskDelete id ->
            ( { model | pending = Just id }, Nothing )

        CancelDelete ->
            ( { model | pending = Nothing }, Nothing )

        ConfirmDelete ->
            ( { model | pending = Nothing, reading = clearReading model.reading model.pending }
            , Maybe.map (\id -> Intent.tag "deleteLetter" [ ( "id", Encode.string id ) ]) model.pending
            )

        Share ->
            ( model, Just (Intent.tag "shareLoved" []) )

        SaveFile ->
            ( model, Just (Intent.tag "saveLovedFile" []) )

        Keep letter ->
            ( model, Just (lovedIntent "keepLoved" letter) )

        OpenKept letter ->
            ( { model | keptOpen = Just letter }, Nothing )

        Dismiss ->
            ( model, Just (Intent.tag "dismissReady" []) )

        ReadWaiting id ->
            ( { model | opening = Just id }, Just (Intent.tag "readWaiting" [ ( "id", Encode.string id ) ]) )

        Ignore ->
            ( model, Nothing )


clearReading : Maybe String -> Maybe String -> Maybe String
clearReading reading pending =
    if reading == pending then
        Nothing

    else
        reading


view : (String -> Phase) -> World.World -> Model -> Html Msg
view phase world model =
    section [ class "letters-page", attribute "aria-labelledby" "letters-heading" ]
        [ h2 [ id "letters-heading" ] [ text "A letter to future you" ]
        , p [ class "lede" ] [ text "Write something for later. It can be for a future you, or for someone you love. It stays sealed until the day you pick." ]
        , composer world model
        , label [ class "btn", attribute "data-testid" "open-loved-file" ]
            [ text "Bring a letter file"
            , input [ class "visually-hidden", type_ "file", id "loved-file", accept "application/json,.json" ] []
            ]
        , maybeShared phase model.file
        , keptButtons world.letters.kept
        , keptList phase model
        , shelf world model
        ]


waiting : World.Waiting -> Html Msg
waiting item =
    section
        [ class "waiting-letter"
        , attribute "data-testid" "waiting-letter"
        , attribute "aria-label"
            (if item.many then
                "Letters are waiting"

             else
                "A letter is waiting"
            )
        ]
        [ div []
            [ p [ class "waiting-title" ]
                [ text
                    (if item.many then
                        "Letters from past you are waiting."

                     else
                        "A letter from past you is waiting."
                    )
                ]
            , p [ class "quiet" ] [ text "It can be opened whenever you feel like it. There's no hurry." ]
            ]
        , div [ class "row" ]
            [ button [ type_ "button", class "btn btn-primary", onClick (ReadWaiting item.firstId) ] [ text "Read it" ]
            , button [ type_ "button", class "btn btn-ghost", onClick Dismiss ] [ text "Not now" ]
            ]
        ]


composer : World.World -> Model -> Html Msg
composer world model =
    let
        loved =
            model.audience == "loved"

        available =
            world.snapshot
    in
    form [ class "letter-compose", onSubmit Seal ]
        [ p [ class "lbl", id "letter-for-label" ] [ text "Who it is for" ]
        , div [ class "choices", attribute "role" "group", attribute "aria-labelledby" "letter-for-label" ]
            [ pick "Future me" (model.audience == "self") (Audience "self") Nothing
            , pick "Someone I love" loved (Audience "loved") (Just "letter-for-loved")
            ]
        , if loved then
            div [ class "date-row" ]
                [ label [ class "lbl", for "loved-name" ] [ text "To" ]
                , input [ id "loved-name", class "field", value model.lovedName, maxlength 80, placeholder "Their name, if you'd like. You can leave this blank.", onInput LovedName ] []
                ]

          else
            text ""
        , label [ class "lbl", for "letter-body" ] [ text "The letter" ]
        , textarea
            [ id "letter-body"
            , class "field letter-body"
            , rows 10
            , value model.text
            , readonly model.busy
            , attribute "data-testid" "letter-body"
            , placeholder
                (if loved then
                    "Write something kind, for them to read on the day you chose."

                 else
                    "Write as if you will open this on the day you chose."
                )
            , onInput SetText
            ]
            []
        , p [ class "lbl", id "open-when-label" ] [ text "When it opens" ]
        , div [ class "choices", attribute "role" "group", attribute "aria-labelledby" "open-when-label" ]
            [ pick "Tomorrow morning" (model.choice == "tomorrow-morning") (Choice "tomorrow-morning") Nothing
            , pick "In a few days" (model.choice == "few-days") (Choice "few-days") Nothing
            , pick "Next week" (model.choice == "next-week") (Choice "next-week") Nothing
            , pick "In a month" (model.choice == "in-a-month") (Choice "in-a-month") Nothing
            , pick "Pick a date" (model.choice == "date") (Choice "date") Nothing
            ]
        , if model.choice == "date" then
            div [ class "date-row" ]
                [ label [ class "lbl", for "open-on" ] [ text "Open on" ]
                , input [ id "open-on", class "field", type_ "date", value model.date, Html.Attributes.min world.tomorrowDate, onInput SetDate ] []
                ]

          else
            text ""
        , p [ class "meta", attribute "data-testid" "open-summary" ] [ text (summary world model) ]
        , if loved then
            p [ class "quiet" ] [ text "You send this one yourself. It is not kept on the future-you shelf." ]

          else
            div []
                [ label [ class "attach" ]
                    [ input [ type_ "checkbox", checked (model.attach && available /= Nothing), disabled (available == Nothing), onCheck Attach ] []
                    , span [] [ text "Include today's check-in, if you'd like future you to see it." ]
                    ]
                , p [ class "quiet" ]
                    [ text
                        (case available of
                            Just _ ->
                                "Optional. It would show the mood from today's check-in, beside however you feel then."

                            Nothing ->
                                "No check-in is saved for today. You can still write, with or without one later."
                        )
                    ]
                , case available of
                    Just snap ->
                        if model.attach then
                            p [ class "quiet" ] [ text ("It will include this " ++ snap.kind ++ " check-in. Mood " ++ snap.mood ++ ", energy " ++ snap.energy ++ ".") ]

                        else
                            text ""

                    Nothing ->
                        text ""
                ]
        , p [ class "quiet", id "letter-network" ] [ text "Sealing and opening ask the public drand network for a time beacon. The words stay on this device, and the seal can't be read early, even from this browser's storage. If drand can't be reached, the letter waits." ]
        , button [ type_ "submit", class "seal-button", disabled model.busy, attribute "aria-describedby" "letter-network", attribute "data-testid" "seal-letter" ]
            [ span [ class "seal-wax", attribute "aria-hidden" "true" ] [ PansyMark.view ]
            , span [ class "seal-caption" ]
                [ text
                    (if model.busy then
                        "Sealing…"

                     else
                        "Seal"
                    )
                ]
            ]
        , p [ class "meta", attribute "role" "status", attribute "aria-live" "polite", attribute "data-testid" "letter-status" ] [ text model.status ]
        , case model.offer of
            Just offer ->
                offerView offer

            Nothing ->
                text ""
        ]


summary : World.World -> Model -> String
summary world model =
    case model.choice of
        "few-days" ->
            world.fewDays

        "next-week" ->
            world.nextWeek

        "in-a-month" ->
            world.inAMonth

        "date" ->
            if model.dateSummary == "" then
                world.tomorrowSummary

            else
                model.dateSummary

        _ ->
            world.tomorrowSummary


pick : String -> Bool -> Msg -> Maybe String -> Html Msg
pick label pressed msg testId =
    button
        ([ type_ "button"
         , class "choice"
         , attribute "aria-pressed"
            (if pressed then
                "true"

             else
                "false"
            )
         , onClick msg
         ]
            ++ (case testId of
                    Just id_ ->
                        [ attribute "data-testid" id_ ]

                    Nothing ->
                        []
               )
        )
        [ text label ]


offerView : Offer -> Html Msg
offerView offer =
    div [ class "stack", attribute "data-testid" "loved-offer" ]
        [ p [ class "quiet" ] [ text (offer.until ++ " You send it yourself, as a link or a file. The words stay inside it, not on a server.") ]
        , if offer.fits then
            div [ class "stack" ]
                [ label [ class "lbl", for "loved-link" ] [ text "The link" ]
                , input [ id "loved-link", class "field share-link", readonly True, value offer.link, attribute "data-testid" "loved-link" ] []
                , button [ type_ "button", class "btn btn-primary", attribute "data-testid" "send-loved", onClick Share ]
                    [ text
                        (if offer.canShare then
                            "Share link"

                         else
                            "Copy link"
                        )
                    ]
                ]

          else
            p [ class "quiet", attribute "data-testid" "loved-too-long" ] [ text "This letter is a bit long for a link. A file can still carry it." ]
        , button [ type_ "button", class "btn", attribute "data-testid" "save-loved-file", onClick SaveFile ] [ text "Save as file" ]
        , p [ class "meta", attribute "role" "status", attribute "aria-live" "polite" ] [ text offer.note ]
        ]


keptList : (String -> Phase) -> Model -> Html Msg
keptList phase model =
    -- kept letters are drawn by the caller through world; this uses model.keptOpen only.
    case model.keptOpen of
        Just letter ->
            sharedArticle phase letter

        Nothing ->
            text ""


shelf : World.World -> Model -> Html Msg
shelf world model =
    div [ class "letter-shelf" ]
        [ div
            (if model.pending /= Nothing then
                [ attribute "aria-hidden" "true" ]

             else
                []
            )
            [ h3 [] [ text "Sealed" ]
        , if List.isEmpty world.letters.sealed then
            p [ class "quiet" ] [ text "No sealed letters. That's fine." ]

          else
            text ""
        , div [ class "stack" ] (List.map (sealed model) world.letters.sealed)
        , h3 [] [ text "Keepsakes" ]
        , if List.isEmpty world.letters.opened then
            p [ class "quiet" ] [ text "Opened letters will rest here." ]

          else
            text ""
        , div [ class "stack" ] (List.map (opened model) world.letters.opened)
        , if model.notice == "" then
            text ""

          else
            p [ class "notice-inline", attribute "role" "status", attribute "aria-live" "polite", attribute "data-testid" "open-status" ] [ text model.notice ]
            ]
        , case model.pending of
            Just _ ->
                div [ class "dialog-backdrop" ]
                    [ div [ class "dialog", attribute "role" "dialog", attribute "aria-modal" "true", attribute "aria-labelledby" "delete-letter-title" ]
                        [ h2 [ id "delete-letter-title" ] [ text "Delete this letter?" ]
                        , p [] [ text "It will leave this browser. Nothing else is asked of you." ]
                        , div [ class "row" ]
                            [ button [ type_ "button", class "btn", id "keep-letter", onClick CancelDelete ] [ text "Keep it" ]
                            , button [ type_ "button", class "btn", attribute "data-testid" "confirm-delete", onClick ConfirmDelete ] [ text "Delete" ]
                            ]
                        ]
                    ]

            Nothing ->
                text ""
        ]


sealed : Model -> SealedLetter -> Html Msg
sealed model letter =
    article [ class "envelope", attribute "data-testid" "sealed-letter" ]
        [ span [ class "wax-dot", attribute "aria-hidden" "true" ] []
        , p [ class "eyebrow" ] [ text letter.eyebrow ]
        , h4 [] [ text letter.heading ]
        , if letter.hasSnapshot then
            p [ class "quiet" ] [ text "A snapshot of how you felt is inside." ]

          else
            text ""
        , if letter.ready then
            button [ type_ "button", class "btn btn-primary", disabled (model.opening /= Nothing), onClick (Open letter.id) ]
                [ text
                    (if model.opening == Just letter.id then
                        "Opening…"

                     else
                        "Open"
                    )
                ]

          else
            p [ class "quiet" ] [ text "It stays closed until then." ]
        , button [ type_ "button", class "btn btn-ghost", onClick (AskDelete letter.id) ] [ text "Delete" ]
        ]


opened : Model -> OpenedLetter -> Html Msg
opened model letter =
    article [ class "keepsake", attribute "data-testid" "opened-letter" ]
        [ p [ class "eyebrow" ] [ text "Opened" ]
        , h4 [] [ text letter.openedLabel ]
        , p [ class "quiet" ] [ text letter.preview ]
        , div [ class "row" ]
            [ button [ type_ "button", class "btn btn-ghost", onClick (Read letter.id) ] [ text "Read" ]
            , button [ type_ "button", class "btn btn-ghost", onClick (AskDelete letter.id) ] [ text "Delete" ]
            ]
        , if model.reading == Just letter.id then
            article [ class "letter-paper", tabindex -1, id "letter-paper", attribute "data-testid" "letter-paper" ]
                [ p [ class "eyebrow" ] [ text "From past you" ]
                , p [ class "meta" ] [ text letter.writtenLabel ]
                , p [ class "letter-text" ] [ text letter.body ]
                , compare letter
                ]

          else
            text ""
        ]


compare : OpenedLetter -> Html msg
compare letter =
    if not letter.showCompare then
        text ""

    else
        div [ class "snapshot-compare", attribute "data-testid" "snapshot-compare" ]
            [ column "Then" letter.then_
            , column "Today" letter.today
            ]


column : String -> Maybe World.Column -> Html msg
column title snap =
    div [ class "snapshot-column" ]
        [ h3 [] [ text title ]
        , case snap of
            Nothing ->
                p [ class "quiet" ] [ text "Nothing saved for this day. That's all right." ]

            Just item ->
                div []
                    [ p [ class "meta" ] [ text item.meta ]
                    , if item.name == "" then
                        text ""

                      else
                        p [ class "snapshot-name" ] [ text item.name ]
                    , p [] [ text item.mood ]
                    , p [] [ text item.energy ]
                    , if item.note == "" then
                        text ""

                      else
                        p [ class "snapshot-note" ] [ text item.note ]
                    ]
        ]


maybeShared : (String -> Phase) -> Maybe Shared -> Html Msg
maybeShared phase letter =
    case letter of
        Just item ->
            sharedArticle phase item

        Nothing ->
            text ""


sharedArticle : (String -> Phase) -> Shared -> Html Msg
sharedArticle phase letter =
    let
        state =
            phase letter.tlock

        opened_ =
            state.phase == "opened"

        kept =
            state.kept || letter.kept
    in
    article [ class "shared-letter", attribute "data-testid" "shared-letter", attribute "aria-labelledby" "shared-letter-title" ]
        [ p [ class "eyebrow" ] [ text "Sealed" ]
        , h2 [ id "shared-letter-title" ]
            [ text
                (if letter.to == "" then
                    "A letter"

                 else
                    "For " ++ letter.to
                )
            ]
        , if opened_ then
            text ""

          else
            p [ class "quiet", attribute "data-testid" "shared-waiting" ] [ text ("This letter opens on " ++ letter.day ++ ".") ]
        , if state.phase == "idle" && not letter.waiting then
            p [ class "quiet" ] [ text "Opening…" ]

          else
            text ""
        , if state.phase == "unavailable" then
            p [ class "quiet", attribute "data-testid" "shared-wait" ] [ text "It can wait. The time beacon can't be reached just now." ]

          else
            text ""
        , if opened_ then
            p [ class "letter-text" ] [ text state.body ]

          else
            text ""
        , button [ type_ "button", class "btn", disabled kept, attribute "data-testid" "keep-loved", onClick (Keep letter) ]
            [ text
                (if kept then
                    "Kept on this device"

                 else
                    "Keep it on this device"
                )
            ]
        ]


keptButtons : List Kept -> Html Msg
keptButtons items =
    if List.isEmpty items then
        text ""

    else
        div [ class "stack" ]
            [ h3 [] [ text "Letters you are keeping" ]
            , div [ class "stack" ]
                (List.map
                    (\item ->
                        button [ type_ "button", class "btn", onClick (OpenKept { to = item.to, opensAt = item.opensAt, tlock = item.tlock, day = "", waiting = False, kept = True }) ]
                            [ text item.label ]
                    )
                    items
                )
            ]


opens : Shared -> Encode.Value
opens letter =
    lovedIntent "openShared" letter


receiveOffer : { until : String, fits : Bool, link : String, canShare : Bool } -> Model -> Model
receiveOffer offer model =
    applyOffer
        { until = offer.until
        , fits = offer.fits
        , link = offer.link
        , canShare = offer.canShare
        , note = ""
        }
        model


sharedView : (String -> Phase) -> Shared -> Html Msg
sharedView =
    sharedArticle


lovedIntent : String -> Shared -> Encode.Value
lovedIntent name letter =
    Intent.tag name
        [ ( "to", Encode.string letter.to )
        , ( "opensAt", Encode.string letter.opensAt )
        , ( "tlock", Encode.string letter.tlock )
        ]


tabindex : Int -> Html.Attribute msg
tabindex value =
    attribute "tabindex" (String.fromInt value)
